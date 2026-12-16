import asyncio
import json
import time
from abc import ABC, abstractmethod

import structlog

log = structlog.get_logger()


class Store(ABC):
    async def ping(self) -> bool:
        return True

    @abstractmethod
    async def get(self, key: str) -> str | None: ...

    @abstractmethod
    async def set(self, key: str, value: str, ttl: int | None = None) -> None: ...

    @abstractmethod
    async def delete(self, key: str) -> None: ...

    @abstractmethod
    async def set_nx(self, key: str, value: str, ttl: int) -> bool: ...

    @abstractmethod
    async def incr(self, key: str, ttl: int) -> int: ...

    async def close(self) -> None:
        return None

    async def get_json(self, key: str):
        raw = await self.get(key)
        if not raw:
            return None
        return json.loads(raw)

    async def set_json(self, key: str, value, ttl: int | None = None) -> None:
        await self.set(key, json.dumps(value, ensure_ascii=False), ttl)

    async def append_capped(self, key: str, item: str, limit: int, ttl: int) -> None:
        current = await self.get_json(key) or []
        current.append(item)
        await self.set_json(key, current[-limit:], ttl)

    @property
    def kind(self) -> str:
        return "memory"


class MemoryStore(Store):
    def __init__(self) -> None:
        self._data: dict[str, tuple[str, float | None]] = {}

    def _read(self, key: str) -> str | None:
        item = self._data.get(key)
        if item is None:
            return None
        value, expires = item
        if expires is not None and expires < time.monotonic():
            self._data.pop(key, None)
            return None
        return value

    async def get(self, key: str) -> str | None:
        return self._read(key)

    async def set(self, key: str, value: str, ttl: int | None = None) -> None:
        expires = None if ttl is None else time.monotonic() + ttl
        self._data[key] = (value, expires)

    async def delete(self, key: str) -> None:
        self._data.pop(key, None)

    async def set_nx(self, key: str, value: str, ttl: int) -> bool:
        if self._read(key) is not None:
            return False
        await self.set(key, value, ttl)
        return True

    async def incr(self, key: str, ttl: int) -> int:
        current = int(self._read(key) or "0") + 1
        await self.set(key, str(current), ttl)
        return current


class RedisStore(Store):
    def __init__(self, client) -> None:
        self.client = client

    @property
    def kind(self) -> str:
        return "redis"

    async def ping(self) -> bool:
        return bool(await self.client.ping())

    async def get(self, key: str) -> str | None:
        value = await self.client.get(key)
        if value is None:
            return None
        return value.decode() if isinstance(value, bytes) else value

    async def set(self, key: str, value: str, ttl: int | None = None) -> None:
        await self.client.set(key, value, ex=ttl)

    async def delete(self, key: str) -> None:
        await self.client.delete(key)

    async def set_nx(self, key: str, value: str, ttl: int) -> bool:
        return bool(await self.client.set(key, value, nx=True, ex=ttl))

    async def incr(self, key: str, ttl: int) -> int:
        count = int(await self.client.incr(key))
        if count == 1:
            await self.client.expire(key, ttl)
        return count

    async def close(self) -> None:
        await self.client.aclose()


async def connect_store(url: str) -> Store:
    if not url or url == "memory":
        return MemoryStore()
    import redis.asyncio as redis
    from redis.asyncio.retry import Retry
    from redis.backoff import NoBackoff
    from app.core.config import get_settings

    settings = get_settings()
    client = redis.from_url(
        url,
        socket_connect_timeout=settings.redis_connect_timeout_seconds,
        socket_timeout=settings.redis_socket_timeout_seconds,
        socket_keepalive=True,
        health_check_interval=30,
        # Never automatically replay INCR or SET NX after an ambiguous timeout.
        retry=Retry(NoBackoff(), 0),
    )
    try:
        await client.ping()
    except asyncio.CancelledError:
        await client.aclose()
        raise
    except Exception as exc:
        await client.aclose()
        log.error("redis_unavailable")
        raise RuntimeError("无法连接 Redis") from exc
    log.info("redis_connected")
    return RedisStore(client)
