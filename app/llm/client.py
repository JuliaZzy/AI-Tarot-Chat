import asyncio
from contextlib import AsyncExitStack, asynccontextmanager
from functools import lru_cache

from langchain_openai import ChatOpenAI

from app.core.config import get_settings

_slot: asyncio.Semaphore | None = None
_background: asyncio.Semaphore | None = None


def model_for(role: str) -> str:
    settings = get_settings()
    if role == "fast":
        return settings.llm_model_fast
    if role == "guard":
        return settings.llm_model_guard
    return settings.llm_model


@lru_cache
def get_llm(role: str = "reading", temperature: float | None = None) -> ChatOpenAI:
    settings = get_settings()
    if role not in ("reading", "memory", "fast", "guard"):
        role = "reading"
    return ChatOpenAI(
        model=model_for(role),
        api_key=settings.llm_api_key or "missing-llm-api-key",
        base_url=settings.llm_base_url,
        temperature=settings.llm_temperature if temperature is None else temperature,
        timeout=settings.llm_timeout_seconds,
        max_retries=2,
        stream_usage=True,
        extra_body={"enable_thinking": False},
    )


def current_llm(config=None, *, temperature: float | None = None, role: str = "reading"):
    configurable = (config or {}).get("configurable") or {}
    if configurable.get("llm") is not None:
        return configurable["llm"]
    from app.core.runtime import get_runtime

    runtime = get_runtime()
    if runtime.llm is not None:
        return runtime.llm
    return get_llm(role, temperature)


@asynccontextmanager
async def llm_slot(*, background: bool = False):
    global _slot, _background
    if _slot is None:
        limit = get_settings().llm_max_concurrency
        _slot = asyncio.Semaphore(limit)
        _background = asyncio.Semaphore(max(1, limit // 4))
    async with AsyncExitStack() as stack:
        # Acquire the smaller gate first. Queued summaries must not consume
        # any of the shared slots while waiting for background capacity.
        if background:
            await stack.enter_async_context(_background)
        await stack.enter_async_context(_slot)
        yield
