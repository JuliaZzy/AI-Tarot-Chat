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

    async def reserve_job(self, owner: str, job_id: str, limit: int, *, initial: dict | None = None) -> str:
        """MemoryStore operations don't suspend. Redis overrides this atomically."""
        key = f"client-job:{owner}:{job_id}"
        if await self.get(key) is not None:
            return "existing"
        if await self.incr(f"rate:{owner}", 60) > limit:
            return "limited"
        if not await self.set_nx(f"client-job-active:{owner}", job_id, 240):
            return "busy"
        await self.set_json(key, initial or {"status": "pending"}, 600)
        return "created"

    async def finish_job(self, owner: str, job_id: str, result: dict) -> None:
        lock = f"client-job-active:{owner}"
        if await self.get(lock) == job_id:
            await self.delete(lock)
        await self.publish_json(f"client-job:{owner}:{job_id}", result, 600)

    @abstractmethod
    async def publish_json(self, key: str, value: dict, ttl: int) -> None:
        """Save the latest snapshot and notify current subscribers."""

    @abstractmethod
    def watch_json(self, key: str):
        """Subscribe before reading the snapshot, so connecting cannot miss completion."""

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
        self._watchers: dict[str, set[asyncio.Event]] = {}

    async def publish_json(self, key: str, value: dict, ttl: int) -> None:
        await self.set_json(key, value, ttl)
        for changed in self._watchers.get(key, ()):
            changed.set()

    async def watch_json(self, key: str):
        changed = asyncio.Event()
        listeners = self._watchers.setdefault(key, set())
        listeners.add(changed)
        try:
            while True:
                changed.clear()
                yield await self.get_json(key)
                await changed.wait()
        finally:
            listeners.remove(changed)
            if not listeners:
                del self._watchers[key]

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

    async def reserve_job(self, owner: str, job_id: str, limit: int, *, initial: dict | None = None) -> str:
        # One round trip through the tunnel. A lost acknowledgement can be
        # retried with the same job id, even after the result is available.
        result = await self.client.eval("""
            if redis.call('EXISTS', KEYS[1]) == 1 then return 'existing' end
            local n = redis.call('INCR', KEYS[2])
            if n == 1 then redis.call('EXPIRE', KEYS[2], 60) end
            if n > tonumber(ARGV[2]) then return 'limited' end
            if not redis.call('SET', KEYS[3], ARGV[1], 'EX', 240, 'NX') then return 'busy' end
            redis.call('SET', KEYS[1], ARGV[3], 'EX', 600)
            return 'created'
        """, 3, f"client-job:{owner}:{job_id}", f"rate:{owner}", f"client-job-active:{owner}",
            job_id, limit, json.dumps(initial or {"status": "pending"}))
        return result.decode()

    async def finish_job(self, owner: str, job_id: str, result: dict) -> None:
        # A client may submit its next question as soon as it sees the result.
        # An expired worker must never release a newer job's lock.
        await self.client.eval("""
            redis.call('SET', KEYS[1], ARGV[2], 'EX', 600)
            if redis.call('GET', KEYS[2]) == ARGV[1] then
                redis.call('DEL', KEYS[2])
            end
            redis.call('PUBLISH', KEYS[1], ARGV[2])
        """, 2, f"client-job:{owner}:{job_id}", f"client-job-active:{owner}",
            job_id, json.dumps(result, ensure_ascii=False))

    async def publish_json(self, key: str, value: dict, ttl: int) -> None:
        data = json.dumps(value, ensure_ascii=False)
        if value.get("status") == "pending" and "partial" in value:
            # A cancelled/timed-out write may still reach Redis on another
            # socket after completion. Never resurrect a job or move it back.
            await self.client.eval("""
                local raw = redis.call('GET', KEYS[1])
                if not raw then return end
                local current = cjson.decode(raw)
                if current.status ~= 'pending' or (current.revision or 0) >= tonumber(ARGV[3]) then return end
                redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2])
                redis.call('PUBLISH', KEYS[1], ARGV[1])
            """, 1, key, data, ttl, value["revision"])
            return
        async with self.client.pipeline() as pipe:
            pipe.set(key, data, ex=ttl)
            pipe.publish(key, data)
            await pipe.execute()

    async def watch_json(self, key: str):
        async with self.client.pubsub() as channel:
            await channel.subscribe(key)
            while True:
                # Wait for the subscribe acknowledgement before the initial GET.
                # Reconcile after a quiet interval or a Redis reconnection.
                item = await channel.get_message(timeout=15)
                if item is None or item["type"] == "subscribe":
                    yield await self.get_json(key)
                elif item["type"] == "message":
                    yield json.loads(item["data"])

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
    except redis.AuthenticationError as exc:
        await client.aclose()
        raise RuntimeError("Redis 认证失败") from exc
    except (redis.ConnectionError, redis.TimeoutError) as exc:
        await client.aclose()
        log.warning("redis_startup_unavailable", error=type(exc).__name__)
        raise ConnectionError("Redis 暂时不可用") from exc
    except Exception as exc:
        await client.aclose()
        log.error("redis_unavailable")
        raise RuntimeError("无法连接 Redis") from exc
    log.info("redis_connected")
    return RedisStore(client)
