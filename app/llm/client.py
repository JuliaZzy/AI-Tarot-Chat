import asyncio
from contextlib import asynccontextmanager
from functools import lru_cache

from langchain_openai import ChatOpenAI

from app.core.config import get_settings

_slot: asyncio.Semaphore | None = None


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
async def llm_slot():
    global _slot
    if _slot is None:
        _slot = asyncio.Semaphore(get_settings().llm_max_concurrency)
    await _slot.acquire()
    try:
        yield
    finally:
        _slot.release()
