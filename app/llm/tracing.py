import os

import structlog

from app.core.config import Settings, get_settings

log = structlog.get_logger()


def configure_langfuse(settings: Settings | None = None) -> bool:
    settings = settings or get_settings()
    enabled = bool(settings.langfuse_enabled and settings.langfuse_public_key and settings.langfuse_secret_key)
    os.environ["LANGFUSE_TRACING_ENABLED"] = "true" if enabled else "false"
    if not enabled:
        return False
    os.environ["LANGFUSE_PUBLIC_KEY"] = settings.langfuse_public_key
    os.environ["LANGFUSE_SECRET_KEY"] = settings.langfuse_secret_key
    os.environ["LANGFUSE_HOST"] = settings.langfuse_host
    os.environ["LANGFUSE_BASE_URL"] = settings.langfuse_host
    return True


def _handler():
    try:
        from langfuse.langchain import CallbackHandler

        return CallbackHandler()
    except Exception:
        try:
            from langfuse.callback import CallbackHandler

            return CallbackHandler()
        except Exception:
            log.warning("langfuse_handler_unavailable")
            return None


def tracing_callbacks(user_id: str, session_id: str | None, name: str) -> tuple[list, dict]:
    settings = get_settings()
    metadata = {
        "langfuse_user_id": user_id,
        "langfuse_session_id": session_id or "",
        "langfuse_tags": [name],
    }
    if not (settings.langfuse_enabled and settings.langfuse_public_key and settings.langfuse_secret_key):
        return [], metadata
    configure_langfuse(settings)
    handler = _handler()
    if handler is None:
        return [], metadata
    return [handler], metadata


def model_run_config(config) -> dict:
    """只把 Langfuse 回调传给模型。

    图自己的回调如果再传进节点里的 astream，on_chat_model_start 会和当前节点互相等待。
    """
    raw = (config or {}).get("callbacks")
    if isinstance(raw, list):
        handlers = raw
    elif raw is not None and hasattr(raw, "handlers"):
        handlers = list(raw.handlers)
    else:
        handlers = []
    kept = [handler for handler in handlers if "langfuse" in handler.__class__.__module__]
    metadata = dict((config or {}).get("metadata") or {})
    return {"callbacks": kept, "metadata": metadata, "tags": list((config or {}).get("tags") or [])}


def graph_config(*, thread_id: str, user_id: str, session_id: str | None, name: str) -> dict:
    callbacks, metadata = tracing_callbacks(user_id, session_id, name)
    return {
        "configurable": {"thread_id": thread_id},
        "callbacks": callbacks,
        "metadata": metadata,
        "run_name": name,
        "recursion_limit": 20,
        "tags": [name],
    }


def flush_langfuse() -> None:
    if os.environ.get("LANGFUSE_TRACING_ENABLED") != "true":
        return
    try:
        from langfuse import get_client

        get_client().flush()
    except Exception:
        log.warning("langfuse_flush_failed")
