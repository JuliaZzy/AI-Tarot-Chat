import asyncio
import uuid
from unittest.mock import AsyncMock, Mock

import pytest
from langchain_core.messages import AIMessage
from sqlalchemy import func, select

from app.api import draws, readings
from app.core.security import read_user_id
from app.db.models import Draw, Reading
from app.domain.errors import PromptError
from app.graphs.reading.nodes import load_context
from app.llm import client as models
from app.memory import repository as repo
from app.memory.online_draws import cached_pick, save_online


async def test_context_reads_overlap_in_independent_sessions(client, runtime, monkeypatch):
    session_id = (await client.post('/sessions')).json()['id']
    user_id = str(read_user_id(client.headers['Authorization'].split()[1]))
    entered = set()
    sessions = []
    ready = asyncio.Event()

    def read(name, value):
        async def run(db, *_):
            if name != 'redis':
                sessions.append(db)
            entered.add(name)
            if len(entered) == 5:
                ready.set()
            await ready.wait()
            if name == 'facts':
                raise ConnectionError('optional read failed')
            return value
        return run

    monkeypatch.setattr(repo, 'get_active_facts', read('facts', []))
    monkeypatch.setattr(repo, 'get_long_term', read('long_term', ['记忆']))
    monkeypatch.setattr(repo, 'get_recent_messages', read('history', [{'role': 'user', 'content': '问'}]))
    monkeypatch.setattr(repo, 'latest_draw_for_session', read('prior_draw', None))
    monkeypatch.setattr(runtime.store, 'get_json', read('redis', ['摘要']))
    async with asyncio.timeout(2):
        result = await load_context({'user_id': user_id, 'session_id': session_id}, {})
    assert len(set(sessions)) == 4
    assert result['facts'] == [] and result['long_term'] == ['记忆']
    assert result['history'][0]['content'] == '问' and result['session_summaries'] == ['摘要']


@pytest.mark.parametrize('route', ['job', 'session'])
async def test_online_inference_precedes_draw_commit_and_recovers_missing_writer(client, runtime, monkeypatch, route):
    started, release = asyncio.Event(), asyncio.Event()
    monkeypatch.setattr(readings, '_schedule', Mock())
    monkeypatch.setattr(draws, '_persist_online', AsyncMock())  # worker disappeared before any SQL
    monkeypatch.setattr(repo, 'wait_for_draw', AsyncMock(side_effect=AssertionError('must use the snapshot')))

    class Delayed:
        async def astream(self, messages, config=None):
            assert '今天注意什么' in messages[-1].content
            started.set()
            await release.wait()
            yield AIMessage(content='## 解牌\n### 01\n你可以先试一试。\n## 整体\n向前看。\n## 建议与反思\n- 试一试')

    runtime.llm = Delayed()
    draw = (await client.post('/draws', json={'question': '今天注意什么', 'spread_id': 'single_card', 'shuffle': True})).json()
    draw_id = draw['draw_id']
    path = f'/draws/{draw_id}/pick'
    picked = (await client.post(path, json={'token': draw['token'], 'numbers': [1]})).json()
    replay = (await client.post(path, json={'token': draw['token'], 'numbers': [2]})).json()
    assert picked['cards'] == replay['cards']
    if route == 'job':
        job = await client.post('/client-jobs', json={'operation': 'reading', 'payload': {'draw_id': draw_id}})
        request = asyncio.create_task(client.get('/client-jobs/' + job.json()['job_id'] + '/events'))
    else:
        request = asyncio.create_task(client.post('/sessions/' + draw['session_id'] + '/readings', json={'draw_id': draw_id}))
    async with asyncio.timeout(4):
        await started.wait()
        async with runtime.session_factory() as db:
            assert await db.get(Draw, uuid.UUID(draw_id)) is None
        release.set()
        response = await request
    assert response.status_code == 200 and 'done' in response.text
    async with runtime.session_factory() as db:
        saved = await db.get(Draw, uuid.UUID(draw_id))
        assert saved.cards[0]['card_id'] == picked['cards'][0]['card_id']
        assert await db.scalar(select(func.count()).select_from(Reading).where(Reading.draw_id == saved.id)) == 1


async def test_two_accounts_overlap_even_with_background_backlog_and_retries(client, runtime, monkeypatch):
    monkeypatch.setattr(models, '_slot', None)
    monkeypatch.setattr(models, '_background', None)
    monkeypatch.setattr(models.get_settings(), 'llm_max_concurrency', 8)
    monkeypatch.setattr(readings, '_schedule', Mock())
    release = asyncio.Event()
    both = asyncio.Event()
    calls = []

    class Concurrent:
        async def astream(self, messages, config=None):
            calls.append(messages[-1].content)
            if len(calls) == 2:
                both.set()
            await release.wait()
            yield AIMessage(content='你可以试一试。')

    runtime.llm = Concurrent()
    active = 0

    async def background():
        nonlocal active
        async with models.llm_slot(background=True):
            active += 1
            await release.wait()

    guest = (await client.post('/auth/guest', json={})).json()
    accounts = [{}, {'Authorization': 'Bearer ' + guest['access_token']}]
    jobs = []
    tasks = [asyncio.create_task(background()) for _ in range(8)]
    try:
        for index, headers in enumerate(accounts):
            session = (await client.post('/sessions', headers=headers)).json()['id']
            body = {'operation': 'followup', 'resource_id': session, 'request_id': 'same-per-account',
                    'payload': {'question': f'第{index}个问题'}}
            accepted = await client.post('/client-jobs', headers=headers, json=body)
            assert accepted.status_code == 202
            retry = await client.post('/client-jobs', headers=headers, json=body)
            assert retry.json() == accepted.json()
            assert (await client.post('/client-jobs', headers=headers, json={**body, 'request_id': 'other-job'})).status_code == 409
            jobs.append((headers, accepted.json()['job_id'], body))
        await asyncio.wait_for(both.wait(), timeout=3)
        assert len(calls) == active == 2
        assert jobs[0][1] != jobs[1][1]
    finally:
        release.set()
        await asyncio.gather(*tasks)
    for headers, job_id, body in jobs:
        response = await client.get('/client-jobs/' + job_id + '/events', headers=headers)
        assert '"status": "done"' in response.text
        assert (await client.post('/client-jobs', headers=headers, json=body)).json()['job_id'] == job_id
    assert len(calls) == 2


async def test_cached_draw_is_bound_to_its_owner_and_session(client, runtime, monkeypatch):
    monkeypatch.setattr(draws, '_persist_online', AsyncMock())
    draw = (await client.post('/draws', json={
        'question': '今天注意什么', 'spread_id': 'single_card', 'shuffle': True,
    })).json()
    did = uuid.UUID(draw['draw_id'])
    await client.post(f'/draws/{did}/pick', json={'token': draw['token'], 'numbers': [1]})
    uid = read_user_id(client.headers['Authorization'].split()[1])
    snapshot = await cached_pick(uid, did)
    assert snapshot and 'deck' not in snapshot
    assert await cached_pick(uuid.uuid4(), did) is None
    wrong = await client.post(f'/sessions/{uuid.uuid4()}/readings', json={'draw_id': str(did)})
    assert wrong.status_code == 404
    assert runtime.llm.calls == 0
    async with runtime.session_factory() as db:
        await save_online(db, snapshot)
        with pytest.raises(PromptError) as mismatch:
            await save_online(db, {**snapshot, 'question': '不同的问题'})
        assert mismatch.value.status == 409
        assert (await db.get(Draw, did)).question == snapshot['question']


async def test_old_job_cannot_release_a_newer_jobs_lock(runtime):
    store = runtime.store
    assert await store.reserve_job('owner', 'old', 20) == 'created'
    await store.delete('client-job-active:owner')  # simulate expiry
    assert await store.reserve_job('owner', 'new', 20) == 'created'
    await store.finish_job('owner', 'old', {'status': 'error'})
    assert await store.reserve_job('owner', 'third', 20) == 'busy'
    await store.finish_job('owner', 'new', {'status': 'done'})
    assert await store.reserve_job('owner', 'third', 20) == 'created'
