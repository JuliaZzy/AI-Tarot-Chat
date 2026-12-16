import asyncio
import uuid
from unittest.mock import AsyncMock

import pytest
from sqlalchemy import func, select

from app.core.security import read_user_id
from app.db.models import ChatSession, Message, Reading
from app.domain.errors import PromptError
from app.memory import repository as repo


@pytest.fixture
async def private_session(client, runtime):
    owner_id = read_user_id(client.headers['Authorization'].split()[1])
    async with runtime.session_factory() as db:
        session = ChatSession(user_id=owner_id, summary='PRIVATE_SUMMARY')
        db.add(session)
        await db.flush()
        db.add(Message(session_id=session.id, role='user', content='PRIVATE_HISTORY'))
        await db.commit()
        session_id = session.id
    await runtime.store.set_json(f'sess_sum:{session_id}', ['PRIVATE_CACHE'], 60)
    guest = (await client.post('/auth/guest', json={})).json()
    return session_id, {'Authorization': 'Bearer ' + guest['access_token']}


async def _saved_counts(runtime):
    async with runtime.session_factory() as db:
        messages = (await db.execute(select(func.count()).select_from(Message))).scalar_one()
        readings = (await db.execute(select(func.count()).select_from(Reading))).scalar_one()
    return messages, readings


@pytest.mark.parametrize('missing', [False, True], ids=['foreign', 'missing'])
@pytest.mark.parametrize('transport', ['json-reading', 'sse-reading', 'json-followup', 'sse-followup', 'job'])
async def test_reading_rejects_unowned_session(client, runtime, private_session, missing, transport):
    session_id, headers = private_session
    target = uuid.uuid4() if missing else session_id
    before = await _saved_counts(runtime)
    question = '请说说之前的对话'
    if transport == 'job':
        response = await client.post('/client-jobs', headers=headers, json={
            'operation': 'followup', 'resource_id': str(target), 'payload': {'question': question},
        })
        assert response.status_code == 202, response.text
        for _ in range(100):
            polled = await client.get('/client-jobs/' + response.json()['job_id'], headers=headers)
            assert polled.status_code == 200, polled.text
            state = polled.json()
            if state['status'] != 'pending':
                break
            await asyncio.sleep(.02)
        assert state == {'status': 'error', 'code': 404, 'detail': '会话不存在'}
    else:
        endpoint = 'followups' if transport.endswith('followup') else 'readings'
        response = await client.post(f'/sessions/{target}/{endpoint}', headers=headers, json={
            'question': question, 'stream': transport.startswith('sse'),
        })
        assert response.status_code == 404, response.text
        assert response.json() == {'detail': '会话不存在'}
    assert runtime.llm.calls == 0
    assert await _saved_counts(runtime) == before


@pytest.mark.parametrize('missing', [False, True], ids=['foreign', 'missing'])
async def test_graph_checks_ownership_before_loading_context(client, runtime, private_session, monkeypatch, missing):
    session_id, headers = private_session
    target = uuid.uuid4() if missing else session_id
    attacker_id = read_user_id(headers['Authorization'].split()[1])
    history = AsyncMock(wraps=repo.get_recent_messages)
    cached = AsyncMock(wraps=runtime.store.get_json)
    monkeypatch.setattr(repo, 'get_recent_messages', history)
    monkeypatch.setattr(runtime.store, 'get_json', cached)
    before = await _saved_counts(runtime)
    with pytest.raises(PromptError) as caught:
        await runtime.reading_graph.ainvoke({
            'user_id': str(attacker_id), 'session_id': str(target),
            'question': '请说说之前的对话', 'draw_id': None, 'follow': True,
        })
    assert caught.value.status == 404
    assert caught.value.message == '会话不存在'
    history.assert_not_awaited()
    cached.assert_not_awaited()
    assert runtime.llm.calls == 0
    assert await _saved_counts(runtime) == before


@pytest.mark.parametrize('endpoint', ['readings', 'followups'])
@pytest.mark.parametrize('stream', [False, True], ids=['json', 'sse'])
async def test_owner_can_read_session_without_draw(client, runtime, private_session, monkeypatch, endpoint, stream):
    from app.api import readings
    from unittest.mock import Mock

    session_id, _ = private_session
    # Avoid starting unrelated background summaries in this authorization test.
    monkeypatch.setattr(readings, '_schedule', Mock())
    before = await _saved_counts(runtime)
    response = await client.post(f'/sessions/{session_id}/{endpoint}', json={
        'question': '那我接下来可以做什么', 'stream': stream,
    })
    assert response.status_code == 200, response.text
    if stream:
        assert 'event: done' in response.text
        assert 'event: error' not in response.text
    else:
        assert response.json()['content']
    assert runtime.llm.calls > 0
    assert await _saved_counts(runtime) == (before[0] + 2, before[1] + 1)
