import asyncio
import json
import uuid
from unittest.mock import Mock

import pytest
from langchain_core.messages import AIMessage

from app.api import readings
from app.api.client_jobs import _events, _preview
from app.core.store import MemoryStore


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
                yield AIMessage(content='## 不需要的标题')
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
    assert runtime.llm.calls == 1 + int(rewrite)
    other = (await client.post('/auth/guest', json={})).json()['access_token']
    assert (await client.get(path + '/events', headers={'Authorization': 'Bearer ' + other})).status_code == 404
    assert (await client.get(path + '/events', headers={'Authorization': ''})).status_code == 401
    assert (await client.get(f'/client-jobs/{uuid.uuid4()}/events')).status_code == 404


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
