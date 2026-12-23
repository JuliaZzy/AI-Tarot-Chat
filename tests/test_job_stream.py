import asyncio
import json
import uuid
from unittest.mock import Mock

import pytest
from langchain_core.messages import AIMessage

from app.api import readings
from app.api.client_jobs import _events, _preview
from app.core.store import MemoryStore
from app.core.security import read_user_id


def states(response):
    assert response.status_code == 200
    assert response.headers['content-type'].startswith('text/event-stream')
    return [json.loads(row[6:]) for row in response.text.splitlines() if row.startswith('data: ')]


def test_display_prefixes_survive_split_markers_and_changes_of_address():
    source = "[关怀]\n该用户可以和你们的朋友聊聊。"
    previews = [_preview(source[:i]) for i in range(len(source) + 1)]
    assert previews[-1] == "你可以和你们的朋友聊聊。"
    assert all(right.startswith(left) for left, right in zip(previews, previews[1:]))
    assert _preview("您可以") == "你可以"


@pytest.mark.parametrize('rewrite', [False, True])
async def test_job_sse_replays_final_state_once_and_enforces_ownership(client, runtime, monkeypatch, rewrite):
    class Model:
        calls = 0

        async def astream(self, messages, config=None):
            self.calls += 1
            if rewrite and self.calls == 1:
                yield AIMessage(content='这里出现了示例牌')
                return
            yield AIMessage(content='你可以和你们的朋友')
            yield AIMessage(content='聊一聊。')

    monkeypatch.setattr(readings, '_schedule', Mock())
    runtime.llm = Model()
    session = (await client.post('/sessions')).json()['id']
    created = await client.post('/client-jobs', json={
        'operation': 'followup', 'resource_id': session, 'payload': {'question': '下一步呢？'},
    })
    path = '/client-jobs/' + created.json()['job_id']
    events = states(await asyncio.wait_for(client.get(path + '/events'), 3))
    final = events[-1]
    assert final['status'] == 'done'
    assert final['reset'] == int(rewrite)
    assert final['result']['content'] == '你可以和你们的朋友聊一聊。'
    assert final['result']['reading_id']
    assert (await client.get(path)).json() == final
    assert states(await client.get(path + '/events')) == [final]
    assert (await client.get(path + '/wait?after=50')).json() == final
    assert runtime.llm.calls == 1 + int(rewrite)
    other = (await client.post('/auth/guest', json={})).json()['access_token']
    assert (await client.get(path + '/events', headers={'Authorization': 'Bearer ' + other})).status_code == 404
    assert (await client.get(path + '/events', headers={'Authorization': ''})).status_code == 401
    assert (await client.get(path + '/wait', headers={'Authorization': 'Bearer ' + other})).status_code == 404
    assert (await client.get(path + '/wait', headers={'Authorization': ''})).status_code == 401
    assert (await client.get(f'/client-jobs/{uuid.uuid4()}/events')).status_code == 404


@pytest.mark.parametrize('subscription', ['events', 'wait?after=0'])
async def test_recommendation_clarification_and_resume(client, runtime, subscription):
    async def submit(body):
        response = await client.post('/client-jobs', json=body)
        assert response.status_code == 202
        path = '/client-jobs/' + response.json()['job_id'] + '/' + subscription
        response = await asyncio.wait_for(client.get(path), 3)
        final = states(response)[-1] if subscription == 'events' else response.json()
        assert final['status'] == 'done'
        replay = await client.get(path)
        assert (states(replay) if subscription == 'events' else [replay.json()]) == [final]
        return final['result']

    runtime.llm.clarify = True
    first = await submit({'operation': 'recommend', 'payload': {'question': '帮我看看'}})
    assert first['status'] == 'need_clarification'
    assert runtime.llm.calls == 1
    runtime.llm.clarify = False
    result = await submit({
        'operation': 'resume', 'resource_id': first['rec_id'], 'payload': {'answer': '我和他的关系'},
    })
    assert result['status'] == 'ok' and result['rec_id'] == first['rec_id']
    assert result['recommendations'] and result['focus'] == '帮我看看；我和他的关系'
    assert runtime.llm.calls == 2


async def test_long_poll_waits_for_new_revision_and_releases_subscription(client, runtime, monkeypatch):
    from app.api import client_jobs

    owner = read_user_id(client.headers['Authorization'].split()[1])
    jid = uuid.uuid4()
    key = f'client-job:{owner}:{jid}'
    path = f'/client-jobs/{jid}/wait'
    store = runtime.store
    one = dict(status='pending', revision=1, sections=['第一张'])
    two = dict(status='pending', revision=2, sections=['第一张', '第二张'])
    assert (await client.get(path)).status_code == 404
    assert (await client.get(path + '?after=-1')).status_code == 422
    await store.publish_json(key, one, 60)
    async with asyncio.timeout(3):
        first = await client.get(path + '?after=0')
        assert first.json() == one
        assert first.headers['cache-control'] == 'no-store'
        assert not store._watchers
        waiting = asyncio.create_task(client.get(path + '?after=1'))
        while key not in store._watchers:
            await asyncio.sleep(0)
        await store.publish_json(key, one, 60)
        await asyncio.sleep(0)
        assert not waiting.done()
        await store.publish_json(key, two, 60)
        assert (await waiting).json() == two
        assert not store._watchers
        monkeypatch.setattr(client_jobs, 'LONG_POLL_SECONDS', 0.03)
        assert (await client.get(path + '?after=2')).json() == two
        assert not store._watchers
        error = dict(status='error', code=503, detail='处理失败')
        await store.publish_json(key, error, 60)
        assert (await client.get(path + '?after=2')).json() == error
        assert not store._watchers


async def test_stream_subscribe_race_live_updates_and_cleanup():
    store = MemoryStore()
    key = 'job'
    initial = {'status': 'pending'}
    await store.set_json(key, initial, 60)
    stream = _events(store, key, initial)
    async with asyncio.timeout(2):
        assert json.loads((await anext(stream))['data']) == initial
        # Update between the endpoint's first GET and the subscription.
        one = dict(initial, revision=1, partial='你')
        await store.publish_json(key, one, 60)
        assert json.loads((await anext(stream))['data']) == one
        next_state = asyncio.create_task(anext(stream))
        await asyncio.sleep(0)
        await store.publish_json(key, one, 60)
        await asyncio.sleep(0)
        assert not next_state.done()
        two = dict(initial, revision=2, partial='你好')
        await store.publish_json(key, two, 60)
        assert json.loads((await next_state)['data']) == two
        await stream.aclose()
        assert not store._watchers


async def test_stream_terminates_on_error(client):
    created = await client.post('/client-jobs', json={'operation': 'reading', 'payload': {'draw_id': 'missing'}})
    path = '/client-jobs/' + created.json()['job_id'] + '/events'
    events = states(await asyncio.wait_for(client.get(path), 3))
    assert events[-1]['status'] == 'error'
    assert events[-1]['code'] == 404


async def test_follow_job_publishes_closed_paragraphs_and_validated_tail(client, runtime, monkeypatch):
    class ParagraphModel:
        async def astream(self, messages, config=None):
            for chunk in ("你可以先", "试试。\r\n\r", "\n接着写", "下来。\n最后", "再看看。"):
                yield AIMessage(content=chunk)

    monkeypatch.setattr(readings, '_schedule', Mock())
    runtime.llm = ParagraphModel()
    published = []
    publish = runtime.store.publish_json

    async def record(key, state, ttl):
        if state.get('status') == 'pending':
            published.append(state['partial'])
        await publish(key, state, ttl)

    monkeypatch.setattr(runtime.store, 'publish_json', record)
    session = (await client.post('/sessions')).json()['id']
    created = await client.post('/client-jobs', json={
        'operation': 'followup', 'resource_id': session, 'payload': {'question': '接下来呢？'},
    })
    path = '/client-jobs/' + created.json()['job_id'] + '/events'
    final = states(await asyncio.wait_for(client.get(path), 3))[-1]
    assert published == [
        '你可以先试试。\r\n', '你可以先试试。\r\n\r\n接着写下来。\n',
        '你可以先试试。\n\n接着写下来。\n最后再看看。\n',
    ]
    assert final['status'] == 'done'
    assert final['result']['content'] == '你可以先试试。\n\n接着写下来。\n最后再看看。'


async def test_follow_tail_precedes_commit_but_done_requires_save(client, runtime, monkeypatch):
    from app.memory import repository

    saving, release, preview = asyncio.Event(), asyncio.Event(), asyncio.Event()
    save, publish = repository.add_turn, runtime.store.publish_json
    answer = '第一段。\n第二段。\n末段没有换行。'

    class Model:
        async def astream(self, messages, config=None):
            yield AIMessage(content=answer)

    async def slow_save(*args, **kwargs):
        saving.set()
        await release.wait()
        return await save(*args, **kwargs)

    async def record(key, state, ttl):
        await publish(key, state, ttl)
        if state.get('partial') == answer + '\n':
            preview.set()

    runtime.llm = Model()
    monkeypatch.setattr(readings, '_schedule', Mock())
    monkeypatch.setattr(repository, 'add_turn', slow_save)
    monkeypatch.setattr(runtime.store, 'publish_json', record)
    session = (await client.post('/sessions')).json()['id']
    job = await client.post('/client-jobs', json={
        'operation': 'followup', 'resource_id': session, 'payload': {'question': '怎么做？'},
    })
    path = '/client-jobs/' + job.json()['job_id']
    async with asyncio.timeout(3):
        try:
            await saving.wait()
            await preview.wait()
            state = (await client.get(path)).json()
            assert state['status'] == 'pending' and state['partial'] == answer + '\n'
        finally:
            release.set()
        final = states(await client.get(path + '/events'))[-1]
    assert final['status'] == 'done'
    assert final['result']['reading_id'] and final['result']['content'] == answer


@pytest.mark.parametrize('failure', ['stalled', 'timeout'])
async def test_slow_preview_and_transient_finish_failure_do_not_lose_answer(client, runtime, monkeypatch, failure):
    from redis.exceptions import TimeoutError as RedisTimeoutError

    entered = asyncio.Event()
    publish, finish = runtime.store.publish_json, runtime.store.finish_job
    attempts = 0

    class Model:
        calls = 0

        async def astream(self, messages, config=None):
            self.calls += 1
            yield AIMessage(content='第一段。\n')
            await entered.wait()
            yield AIMessage(content='第二段。\n第三段。')

    async def unreliable_preview(key, state, ttl):
        if state.get('status') == 'pending':
            entered.set()
            if failure == 'stalled':
                await asyncio.Event().wait()
            raise RedisTimeoutError()
        await publish(key, state, ttl)

    async def retry_finish(*args):
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise RedisTimeoutError()
        await finish(*args)

    runtime.llm = Model()
    monkeypatch.setattr(readings, '_schedule', Mock())
    monkeypatch.setattr(runtime.store, 'publish_json', unreliable_preview)
    monkeypatch.setattr(runtime.store, 'finish_job', retry_finish)
    session = (await client.post('/sessions')).json()['id']
    job = await client.post('/client-jobs', json={
        'operation': 'followup', 'resource_id': session, 'payload': {'question': '下一步呢？'},
    })
    path = '/client-jobs/' + job.json()['job_id']
    final = states(await asyncio.wait_for(client.get(path + '/events'), 3))[-1]
    assert final['status'] == 'done' and final['result']['content'] == '第一段。\n第二段。\n第三段。'
    assert (await client.get(path)).json() == final
    assert attempts == 2 and runtime.llm.calls == 1
