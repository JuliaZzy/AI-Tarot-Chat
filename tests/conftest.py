import os

import pytest

os.environ["LANGFUSE_ENABLED"] = "false"
os.environ["EMBED_ON_STARTUP"] = "false"
os.environ["CRISIS_USE_LLM"] = "false"
os.environ["REDIS_URL"] = ""


@pytest.fixture
async def runtime(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite+aiosqlite:///" + (tmp_path / "t.db").as_posix())
    monkeypatch.setenv("REDIS_URL", "")
    monkeypatch.setenv("EMBED_ON_STARTUP", "false")
    monkeypatch.setenv("CRISIS_USE_LLM", "false")
    monkeypatch.setenv("LANGFUSE_ENABLED", "false")
    from app.core.bootstrap import build_runtime, shutdown_runtime
    from app.core.config import get_settings

    get_settings.cache_clear()
    rt = await build_runtime()
    yield rt
    await shutdown_runtime(rt)
    get_settings.cache_clear()


@pytest.fixture
async def client(runtime, monkeypatch):
    from httpx import ASGITransport, AsyncClient

    from app.core.wechat import WechatIdentity
    from app.main import app
    from tests.fakes import FakeLLM
    import app.core.wechat as wechat

    async def fake_exchange(code: str) -> WechatIdentity:
        return WechatIdentity(openid=f"test-{code}", unionid=None)

    monkeypatch.setattr(wechat, "exchange_code", fake_exchange)
    runtime.llm = FakeLLM()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test", follow_redirects=True) as http:
        login = await http.post("/auth/wechat", json={"code": "tester"})
        assert login.status_code == 200, login.text
        http.headers["Authorization"] = f"Bearer {login.json()['access_token']}"
        yield http
