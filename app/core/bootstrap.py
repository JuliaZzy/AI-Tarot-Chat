import asyncio
from langgraph.checkpoint.memory import MemorySaver
from time import monotonic

import structlog

from app.core.config import get_settings
from app.core.runtime import AppRuntime, set_runtime
from app.core.store import connect_store
from app.db.session import align_draw_table, align_user_table, create_tables, make_engine, make_session_factory
from app.graphs.memory.graph import build_memory_graph
from app.graphs.reading.graph import build_reading_graph
from app.graphs.recommend.graph import build_recommend_graph
from app.llm.tracing import configure_langfuse, flush_langfuse
from app.memory.repository import release_stuck_sessions
from app.recommend.index import SpreadIndex

log = structlog.get_logger()


async def _stage(name, operation):
    started = monotonic()
    log.info("startup_stage_started", stage=name)
    result = await operation
    log.info("startup_stage_finished", stage=name, seconds=round(monotonic() - started, 2))
    return result


async def build_runtime() -> AppRuntime:
    settings = get_settings()
    langfuse_on = configure_langfuse(settings)
    engine = make_engine(settings.database_url)
    store = None
    factory = make_session_factory(engine)

    async def prepare_database():
        await _stage("database_create_tables", create_tables(engine))
        await _stage("database_align_users", align_user_table(engine))
        await _stage("database_align_draws", align_draw_table(engine))
        async with factory() as db:
            await _stage("database_release_sessions", release_stuck_sessions(db))

    async def prepare_cache():
        nonlocal store
        store = await _stage("redis_connect", connect_store(settings.redis_url))

    tasks = [asyncio.create_task(prepare_database()), asyncio.create_task(prepare_cache())]
    try:
        await asyncio.gather(*tasks)
        index = SpreadIndex(settings)
        await _stage("spread_index", index.prepare())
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
    except BaseException:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        if store is not None:
            await store.close()
        await engine.dispose()
        raise


async def shutdown_runtime(runtime: AppRuntime | None = None) -> None:
    from app.core.runtime import get_runtime

    runtime = runtime or get_runtime()
    flush_langfuse()
    await runtime.store.close()
    await runtime.engine.dispose()
    set_runtime(None)
