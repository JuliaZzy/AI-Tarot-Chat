from sqlalchemy import event, inspect, text
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.db.base import Base


def make_engine(url: str) -> AsyncEngine:
    kwargs: dict = {}
    if url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}
        if ":memory:" in url:
            kwargs["poolclass"] = StaticPool
    elif url.startswith("postgresql+asyncpg:"):
        # Keep the existing 15-connection ceiling, but retain more warm
        # connections for parallel reads. Prefer recently used tunnel sockets.
        kwargs.update(pool_size=10, max_overflow=5, pool_use_lifo=True,
                      pool_timeout=5, pool_recycle=300,
                      connect_args={"timeout": 8, "command_timeout": 12})
    engine = create_async_engine(url, **kwargs)
    if url.startswith("sqlite"):

        @event.listens_for(engine.sync_engine, "connect")
        def _enable_foreign_keys(dbapi_connection, _connection_record) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


def make_session_factory(engine: AsyncEngine) -> async_sessionmaker:
    return async_sessionmaker(engine, expire_on_commit=False)


async def create_tables(engine: AsyncEngine) -> None:
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)


async def align_user_table(engine: AsyncEngine) -> None:
    """把旧的用户名密码表改成微信 openid。新库已由 create_all 建成，这里直接返回。"""

    def _sync(connection) -> None:
        inspector = inspect(connection)
        if not inspector.has_table("users"):
            return
        columns = {column["name"] for column in inspector.get_columns("users")}
        if "openid" in columns and "username" not in columns and "password_hash" not in columns:
            return
        if "openid" not in columns:
            connection.execute(text("ALTER TABLE users ADD COLUMN openid VARCHAR(64)"))
        if "unionid" not in columns:
            connection.execute(text("ALTER TABLE users ADD COLUMN unionid VARCHAR(64)"))
        if "username" in columns:
            connection.execute(text("ALTER TABLE users DROP COLUMN username"))
        if "password_hash" in columns:
            connection.execute(text("ALTER TABLE users DROP COLUMN password_hash"))
        connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_openid ON users (openid)"))

    async with engine.begin() as connection:
        await connection.run_sync(_sync)


async def align_draw_table(engine: AsyncEngine) -> None:
    """旧库补上切牌时抽出的指示牌。新库已由 create_all 建成。"""

    def _sync(connection) -> None:
        inspector = inspect(connection)
        if not inspector.has_table("draws"):
            return
        columns = {column["name"] for column in inspector.get_columns("draws")}
        if "significator" in columns:
            return
        connection.execute(text("ALTER TABLE draws ADD COLUMN significator JSON"))

    async with engine.begin() as connection:
        await connection.run_sync(_sync)
