from langgraph.checkpoint.memory import MemorySaver

from app.core.config import get_settings
from app.core.runtime import AppRuntime, set_runtime
from app.core.security import hash_password
from app.core.store import connect_store
from app.db.models import User
from app.db.session import create_tables, make_engine, make_session_factory
from app.graphs.memory.graph import build_memory_graph
from app.graphs.reading.graph import build_reading_graph
from app.graphs.recommend.graph import build_recommend_graph
from app.llm.tracing import configure_langfuse, flush_langfuse
from app.memory.repository import get_user_by_name, release_stuck_sessions
from app.recommend.index import SpreadIndex


async def ensure_local_user(factory, settings) -> None:
    async with factory() as db:
        existing = await get_user_by_name(db, settings.local_username)
        if existing is not None:
            return
        db.add(User(username=settings.local_username, password_hash=hash_password(settings.local_password)))
        await db.commit()


async def build_runtime() -> AppRuntime:
    settings = get_settings()
    langfuse_on = configure_langfuse(settings)
    engine = make_engine(settings.database_url)
    await create_tables(engine)
    factory = make_session_factory(engine)
    async with factory() as db:
        await release_stuck_sessions(db)
    await ensure_local_user(factory, settings)
    store = await connect_store(settings.redis_url)
    index = SpreadIndex(settings)
    await index.prepare()
    runtime = AppRuntime(
        engine=engine,
        session_factory=factory,
        store=store,
        index=index,
        reading_graph=build_reading_graph(),
        memory_graph=build_memory_graph(),
        recommend_graph=build_recommend_graph(MemorySaver()),
        langfuse_on=langfuse_on,
    )
    set_runtime(runtime)
    return runtime


async def shutdown_runtime(runtime: AppRuntime | None = None) -> None:
    from app.core.runtime import get_runtime

    runtime = runtime or get_runtime()
    flush_langfuse()
    await runtime.store.close()
    await runtime.engine.dispose()
    set_runtime(None)
