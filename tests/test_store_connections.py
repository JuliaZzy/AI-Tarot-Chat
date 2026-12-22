import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import pytest
from redis.exceptions import ConnectionError as RedisConnectionError

from app.core.config import get_settings
from app.core.store import connect_store


async def test_redis_connection_policy(monkeypatch):
    import redis.asyncio as redis
    client = SimpleNamespace(ping=AsyncMock(return_value=True), aclose=AsyncMock())
    factory = Mock(return_value=client)
    monkeypatch.setattr(redis, 'from_url', factory)
    store = await connect_store('redis://127.0.0.1:16379/0')
    options = factory.call_args.kwargs
    assert options['socket_connect_timeout'] == get_settings().redis_connect_timeout_seconds > 2
    assert options['socket_timeout'] == get_settings().redis_socket_timeout_seconds > 2
    assert options['socket_keepalive'] is True
    assert options['health_check_interval'] == 30
    assert options['retry']._retries == 0
    assert await store.ping()
    await store.close()
    client.aclose.assert_awaited_once()


async def test_cancelled_connection_is_closed_and_not_retried(monkeypatch):
    import redis.asyncio as redis
    client = SimpleNamespace(ping=AsyncMock(side_effect=asyncio.CancelledError), aclose=AsyncMock())
    monkeypatch.setattr(redis, 'from_url', Mock(return_value=client))
    with pytest.raises(asyncio.CancelledError):
        await connect_store('redis://127.0.0.1:16379/0')
    client.ping.assert_awaited_once()
    client.aclose.assert_awaited_once()


async def test_cache_outage_returns_503_without_replaying_request(client, runtime, monkeypatch):
    incr = AsyncMock(side_effect=RedisConnectionError('private-credential-example'))
    monkeypatch.setattr(runtime.store, 'incr', incr)
    response = await client.post('/spreads/recommend', json={'question': '下一步怎么做'})
    assert response.status_code == 503
    assert 'private-credential-example' not in response.text
    incr.assert_awaited_once()


async def test_health_detects_cache_outage_and_recovers(client, runtime, monkeypatch):
    assert (await client.get('/healthz')).status_code == 200
    ping = AsyncMock(side_effect=RedisConnectionError('private-credential-example'))
    monkeypatch.setattr(runtime.store, 'ping', ping)
    response = await client.get('/healthz')
    assert response.status_code == 503
    assert response.json()['dependencies'] == {'database': 'ok', 'cache': 'unavailable'}
    assert 'private-credential-example' not in response.text
    assert (await client.get('/livez')).status_code == 200
    ping.side_effect = None
    ping.return_value = True
    assert (await client.get('/healthz')).status_code == 200


async def test_temporary_redis_startup_failure_is_retryable(monkeypatch):
    import redis.asyncio as redis
    from app.main import _startup_retryable

    cache = SimpleNamespace(ping=AsyncMock(side_effect=RedisConnectionError('tunnel starting')), aclose=AsyncMock())
    monkeypatch.setattr(redis, 'from_url', Mock(return_value=cache))
    with pytest.raises(ConnectionError) as error:
        await connect_store('redis://localhost:16379/0')
    assert _startup_retryable(error.value)
    cache.aclose.assert_awaited_once()


async def test_redis_auth_failure_does_not_retry_as_a_network_error(monkeypatch):
    import redis.asyncio as redis
    from app.main import _startup_retryable

    cache = SimpleNamespace(ping=AsyncMock(side_effect=redis.AuthenticationError('private')), aclose=AsyncMock())
    monkeypatch.setattr(redis, 'from_url', Mock(return_value=cache))
    with pytest.raises(RuntimeError) as error:
        await connect_store('redis://localhost:16379/0')
    assert not _startup_retryable(error.value)
    assert 'private' not in str(error.value)
    cache.aclose.assert_awaited_once()
