import asyncio
from contextlib import asynccontextmanager
from functools import lru_cache

from langchain_ollama import ChatOllama

from app.core.config import get_settings

_slot: asyncio.Semaphore | None = None


def _build(temperature: float) -> ChatOllama:
    settings = get_settings()
    kwargs = dict(
        base_url=settings.llm_base_url,
        model=settings.llm_model,
        num_ctx=settings.llm_num_ctx,
        temperature=temperature,
        # Windows 系统代理会把本机 Ollama 转成空的 502，本地调用不走环境代理。
        client_kwargs={"timeout": settings.llm_timeout_seconds, "trust_env": False},
        keep_alive=settings.llm_keep_alive,
    )
    try:
        return ChatOllama(**kwargs, reasoning=False)
    except TypeError:
        return ChatOllama(**kwargs)


@lru_cache
def get_llm(temperature: float | None = None) -> ChatOllama:
    settings = get_settings()
    return _build(settings.llm_temperature if temperature is None else temperature)


def current_llm(config=None, *, temperature: float | None = None):
    configurable = (config or {}).get("configurable") or {}
    if configurable.get("llm") is not None:
        return configurable["llm"]
    from app.core.runtime import get_runtime

    runtime = get_runtime()
    if runtime.llm is not None:
        return runtime.llm
    return get_llm(temperature)


@asynccontextmanager
async def llm_slot():
    global _slot
    if _slot is None:
        _slot = asyncio.Semaphore(get_settings().llm_max_concurrency)
    await _slot.acquire()
    try:
        yield
    finally:
        _slot.release()
