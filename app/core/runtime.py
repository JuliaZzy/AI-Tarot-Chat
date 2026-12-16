from dataclasses import dataclass
from typing import Any

from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from app.core.store import Store


@dataclass
class AppRuntime:
    engine: AsyncEngine
    session_factory: async_sessionmaker
    store: Store
    index: Any
    reading_graph: Any
    memory_graph: Any
    recommend_graph: Any
    llm: Any = None
    langfuse_on: bool = False


_runtime: AppRuntime | None = None


def set_runtime(runtime: AppRuntime | None) -> None:
    global _runtime
    _runtime = runtime


def get_runtime() -> AppRuntime:
    if _runtime is None:
        raise RuntimeError("后端还没有完成启动")
    return _runtime
