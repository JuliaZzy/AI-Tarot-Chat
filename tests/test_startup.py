import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

import app.main as main


def make_app():
    app = FastAPI(lifespan=main.lifespan)
    app.middleware('http')(main.readiness_gate)
    app.add_api_route('/healthz', main.healthz)
    app.add_api_route('/livez', main.livez)
    app.add_api_route('/business', lambda: {'result': 'ok'})
    return app


async def test_slow_startup_binds_without_serving_business(monkeypatch):
    monkeypatch.setattr(main.get_settings(), 'startup_background', True)
    started, release = asyncio.Event(), asyncio.Event()
    runtime = SimpleNamespace(store=SimpleNamespace(kind='memory'), langfuse_on=False)

    async def slow_build():
        started.set()
        await release.wait()
        return runtime

    monkeypatch.setattr(main, 'build_runtime', slow_build)
    monkeypatch.setattr(main, 'dependency_health', AsyncMock(return_value={'database': 'ok', 'cache': 'ok'}))
    shutdown = AsyncMock()
    monkeypatch.setattr(main, 'shutdown_runtime', shutdown)
    import app.core.runtime as runtime_module
    monkeypatch.setattr(runtime_module, 'get_runtime', lambda: runtime)
    app = make_app()
    # Entering lifespan must finish while initialization is still blocked.
    async with asyncio.timeout(2), main.lifespan(app):
        await started.wait()
        async with AsyncClient(transport=ASGITransport(app=app), base_url='http://test') as client:
            assert (await client.get('/livez')).status_code == 200
            assert (await client.get('/healthz')).status_code == 503
            response = await client.get('/business')
            assert response.status_code == 503
            assert response.headers['retry-after'] == '3'
            release.set()
            while app.state.startup_status == 'starting':
                await asyncio.sleep(0)
            assert (await client.get('/healthz')).json()['status'] == 'ok'
            assert (await client.get('/business')).status_code == 200
    shutdown.assert_awaited_once_with(runtime)


async def test_failed_initialization_remains_unhealthy(monkeypatch, capsys):
    monkeypatch.setattr(main.get_settings(), 'startup_background', True)
    monkeypatch.setattr(main, 'build_runtime', AsyncMock(side_effect=RuntimeError('private-credential-example')))
    shutdown = AsyncMock()
    monkeypatch.setattr(main, 'shutdown_runtime', shutdown)
    app = make_app()
    async with asyncio.timeout(2), main.lifespan(app):
        while app.state.startup_status == 'starting':
            await asyncio.sleep(0)
        async with AsyncClient(transport=ASGITransport(app=app), base_url='http://test') as client:
            assert (await client.get('/healthz')).json()['status'] == 'failed'
            assert (await client.get('/livez')).status_code == 503
            assert (await client.get('/business')).status_code == 503
    shutdown.assert_not_awaited()
    assert 'private-credential-example' not in capsys.readouterr().out


async def test_startup_retries_until_the_database_accepts(monkeypatch):
    monkeypatch.setattr(main.get_settings(), 'startup_background', True)
    monkeypatch.setattr(main.get_settings(), 'startup_timeout_seconds', 30)
    runtime = SimpleNamespace(store=SimpleNamespace(kind='memory'), langfuse_on=False)
    calls = {'n': 0}

    async def flaky_build():
        calls['n'] += 1
        if calls['n'] < 3:
            raise TimeoutError('database closed')
        return runtime

    monkeypatch.setattr(main, 'build_runtime', flaky_build)
    monkeypatch.setattr(main, 'dependency_health', AsyncMock(return_value={'database': 'ok', 'cache': 'ok'}))
    monkeypatch.setattr(main, 'shutdown_runtime', AsyncMock())
    import app.core.runtime as runtime_module
    monkeypatch.setattr(runtime_module, 'get_runtime', lambda: runtime)

    async def immediate(_delay):
        return None

    monkeypatch.setattr(main, '_pause', immediate)
    app = make_app()
    async with asyncio.timeout(2), main.lifespan(app):
        while app.state.startup_status == 'starting':
            await asyncio.sleep(0)
        assert calls['n'] == 3
        async with AsyncClient(transport=ASGITransport(app=app), base_url='http://test') as client:
            assert (await client.get('/healthz')).json()['status'] == 'ok'


async def test_shutdown_cancels_incomplete_warmup(monkeypatch):
    monkeypatch.setattr(main.get_settings(), 'startup_background', True)
    started, cancelled = asyncio.Event(), asyncio.Event()

    async def pending_build():
        started.set()
        try:
            await asyncio.Event().wait()
        finally:
            cancelled.set()

    monkeypatch.setattr(main, 'build_runtime', pending_build)
    async with asyncio.timeout(2), main.lifespan(make_app()):
        await started.wait()
    assert cancelled.is_set()
