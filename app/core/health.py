import asyncio

import structlog
from sqlalchemy import text

from app.core.config import get_settings

log = structlog.get_logger()


async def dependency_health(runtime) -> dict[str, str]:
    async def database():
        async with runtime.engine.connect() as connection:
            await connection.execute(text('SELECT 1'))

    async def cache():
        if not await runtime.store.ping():
            raise RuntimeError('cache_ping_failed')

    async def check(name, operation):
        try:
            async with asyncio.timeout(get_settings().dependency_health_timeout_seconds):
                await operation()
            return name, 'ok'
        except Exception as exc:
            log.warning('dependency_unavailable', dependency=name, error=type(exc).__name__)
            return name, 'unavailable'

    return dict(await asyncio.gather(check('database', database), check('cache', cache)))
