"""Read-only end-to-end check; never creates tables or prints connection URLs."""
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import get_settings


async def main():
    import asyncpg
    import redis.asyncio as redis

    settings = get_settings()
    failed = False
    try:
        connection = await asyncpg.connect(
            settings.database_url.replace("postgresql+asyncpg://", "postgresql://", 1), timeout=30
        )
        try:
            assert await connection.fetchval("SELECT 1", timeout=10) == 1
        finally:
            await connection.close()
        print("PostgreSQL: OK")
    except Exception as exc:
        print(f"PostgreSQL: FAILED ({type(exc).__name__})")
        failed = True
    client = redis.from_url(settings.redis_url, socket_connect_timeout=30, socket_timeout=10)
    try:
        assert await client.ping()
        print("Redis: OK")
    except Exception as exc:
        print(f"Redis: FAILED ({type(exc).__name__})")
        failed = True
    finally:
        await client.aclose()
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
