import asyncio
from time import monotonic

import structlog
from sqlalchemy import text

from app.core.config import get_settings

log = structlog.get_logger()


async def dependency_health(runtime) -> dict[str, str]:
    async def database():
        started = monotonic()
        async with runtime.engine.connect() as connection:
            acquired = monotonic()
            await connection.execute(text('SELECT 1'))
            log.info('database_probe', acquire_ms=round((acquired - started) * 1000),
                     query_ms=round((monotonic() - acquired) * 1000))

    async def cache():
        if not await runtime.store.ping():
            raise RuntimeError('cache_ping_failed')

    async def check(name, operation):
        started = monotonic()
        try:
            async with asyncio.timeout(get_settings().dependency_health_timeout_seconds):
                await operation()
            log.info('dependency_ready', dependency=name, elapsed_ms=round((monotonic() - started) * 1000))
            return name, 'ok'
        except Exception as exc:
            log.warning('dependency_unavailable', dependency=name, error=type(exc).__name__,
                        elapsed_ms=round((monotonic() - started) * 1000))
            return name, 'unavailable'

    return dict(await asyncio.gather(check('database', database), check('cache', cache)))
