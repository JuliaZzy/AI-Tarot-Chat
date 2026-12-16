from app.core.config import get_settings
from app.llm.client import current_llm, get_llm, model_for


def test_roles_use_the_configured_models(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    monkeypatch.setenv("LLM_MODEL", "qwen3.7-plus")
    monkeypatch.setenv("LLM_MODEL_FAST", "qwen3.8-flash")
    monkeypatch.setenv("LLM_MODEL_GUARD", "qwen3.7-flash")
    get_settings.cache_clear()
    get_llm.cache_clear()

    assert model_for("reading") == "qwen3.7-plus"
    assert model_for("memory") == "qwen3.7-plus"
    assert model_for("fast") == "qwen3.8-flash"
    assert model_for("guard") == "qwen3.7-flash"

    reading = get_llm("reading", 0.7)
    fast = get_llm("fast", 0.2)
    guard = get_llm("guard", 0.0)
    assert reading.model_name == "qwen3.7-plus"
    assert fast.model_name == "qwen3.8-flash"
    assert guard.model_name == "qwen3.7-flash"
    assert reading.extra_body == {"enable_thinking": False}
    assert fast.temperature == 0.2
    assert guard.temperature == 0.0

    injected = object()
    assert current_llm({"configurable": {"llm": injected}}, role="fast") is injected
    get_llm.cache_clear()
    get_settings.cache_clear()
