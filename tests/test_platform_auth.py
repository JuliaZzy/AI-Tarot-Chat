import pytest
import asyncio

from app.core import douyin
from app.core.config import get_settings


async def test_guest_resume_and_isolation(client):
    first = await client.post('/auth/guest', json={})
    assert first.status_code == 200
    data = first.json()
    assert len(data['resume_key']) == 64
    headers = {'Authorization': 'Bearer ' + data['access_token']}
    draw = await client.post('/draws', headers=headers, json={'question': '今天如何', 'spread_id': 'single_card'})
    assert draw.status_code == 200
    draw_id = draw.json()['draw_id']
    shuffled = await client.post(f'/draws/{draw_id}/shuffle', headers=headers, json={'token': draw.json()['token']})
    assert shuffled.status_code == 200
    picked = await client.post(
        f'/draws/{draw_id}/pick',
        headers=headers,
        json={'token': shuffled.json()['token'], 'numbers': [8]},
    )
    assert picked.status_code == 200
    resumed = await client.post('/auth/guest', json={'resume_key': data['resume_key']})
    assert resumed.status_code == 200
    history = None
    resumed_headers = {'Authorization': 'Bearer ' + resumed.json()['access_token']}
    for _ in range(80):
        history = await client.get('/history/draws', headers=resumed_headers)
        draws = history.json()['draws']
        if draws and draws[0]['id'] == draw.json()['draw_id']:
            break
        await asyncio.sleep(0.02)
    assert history.json()['draws'][0]['id'] == draw.json()['draw_id']
    other = (await client.post('/auth/guest', json={})).json()
    other_headers = {'Authorization': 'Bearer ' + other['access_token']}
    assert (await client.get('/history/draws', headers=other_headers)).json()['draws'] == []
    assert (await client.get('/history/draws/' + draw.json()['draw_id'], headers=other_headers)).status_code == 404
    assert (await client.post('/auth/guest', json={'resume_key': '0' * 64})).status_code == 401
    assert (await client.post('/auth/guest', json={'resume_key': 'short'})).status_code == 422


async def test_douyin_namespace(client, monkeypatch):
    async def exchange(code):
        return douyin.DouyinIdentity(openid='test-tester')
    monkeypatch.setattr(douyin, 'exchange_code', exchange)
    wx_draw = await client.post('/draws', json={'question': '微信', 'spread_id': 'single_card'})
    assert wx_draw.status_code == 200
    login = await client.post('/auth/douyin', json={'code': 'code'})
    assert login.status_code == 200
    headers = {'Authorization': 'Bearer ' + login.json()['access_token']}
    assert (await client.get('/history/draws', headers=headers)).json()['draws'] == []
    assert 'session_key' not in login.json()
    assert (await client.post('/auth/douyin', json={'code': ''})).status_code == 422


async def test_douyin_exchange(monkeypatch):
    monkeypatch.setattr(get_settings(), 'douyin_app_id', 'tt-test')
    monkeypatch.setattr(get_settings(), 'douyin_app_secret', 'server-secret')
    def fetch(body):
        assert body == {'appid': 'tt-test', 'secret': 'server-secret', 'code': 'code'}
        return {'err_no': 0, 'data': {'openid': 'openid', 'session_key': 'private'}}
    monkeypatch.setattr(douyin, '_fetch', fetch)
    assert (await douyin.exchange_code('code')).openid == 'openid'
    monkeypatch.setattr(douyin, '_fetch', lambda body: {'err_no': 40018, 'data': {}})
    from app.domain.errors import AppError
    with pytest.raises(AppError) as error:
        await douyin.exchange_code('bad')
    assert error.value.status == 401


async def test_douyin_missing_credentials(monkeypatch):
    monkeypatch.setattr(get_settings(), 'douyin_app_secret', '')
    from app.domain.errors import AppError
    with pytest.raises(AppError) as error:
        await douyin.exchange_code('code')
    assert error.value.status == 503


async def test_client_jobs_polling_and_ownership(client):
    job = await client.post('/client-jobs', json={'operation': 'recommend', 'payload': {'question': '这段关系如何'}})
    assert job.status_code == 202, job.text
    job_id = job.json()['job_id']
    for _ in range(100):
        state = await client.get('/client-jobs/' + job_id)
        assert state.status_code == 200
        if state.json()['status'] != 'pending':
            break
        await asyncio.sleep(.02)
    assert state.json()['status'] == 'done', state.text
    assert state.json()['result']['recommendations']
    other = (await client.post('/auth/guest', json={})).json()
    assert (await client.get('/client-jobs/' + job_id, headers={'Authorization': 'Bearer ' + other['access_token']})).status_code == 404
    rec_id = state.json()['result']['rec_id']
    assert (await client.post('/spreads/recommend/' + rec_id + '/resume', json={'answer': '继续'}, headers={'Authorization': 'Bearer ' + other['access_token']})).status_code == 404
    assert (await client.post('/client-jobs', json={'operation': 'arbitrary', 'payload': {}})).status_code == 422
    assert (await client.post('/client-jobs', json={'operation': 'followup', 'payload': {'question': '下一步'}})).status_code == 422


async def test_client_job_failure_releases_lock(client):
    job = await client.post('/client-jobs', json={'operation': 'reading', 'payload': {'draw_id': 'missing'}})
    assert job.status_code == 202
    for _ in range(100):
        state = (await client.get('/client-jobs/' + job.json()['job_id'])).json()
        if state['status'] != 'pending':
            break
        await asyncio.sleep(.02)
    assert state['status'] == 'error'
    assert state['code'] == 404
    next_job = await client.post('/client-jobs', json={'operation': 'recommend', 'payload': {'question': '下一步'}})
    assert next_job.status_code == 202
    # Let the background task finish before its fixture database is closed.
    for _ in range(100):
        if (await client.get('/client-jobs/' + next_job.json()['job_id'])).json()['status'] != 'pending':
            break
        await asyncio.sleep(.02)
