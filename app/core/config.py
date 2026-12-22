from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://tarot:tarot@127.0.0.1:5433/tarot"
    redis_url: str = "redis://127.0.0.1:6379/0"
    redis_connect_timeout_seconds: float = Field(default=10, gt=0)
    redis_socket_timeout_seconds: float = Field(default=10, gt=0)
    dependency_health_timeout_seconds: float = Field(default=10, gt=0)
    startup_background: bool = False
    startup_timeout_seconds: float = Field(default=300, gt=0)

    llm_base_url: str = "https://dashscope.aliyuncs.com/compatible-mode/v1"
    llm_api_key: str = ""
    llm_model: str = "qwen3.7-plus"
    llm_model_fast: str = "qwen3.8-flash"
    llm_model_guard: str = "qwen3.7-flash"
    llm_max_concurrency: int = Field(default=8, gt=0)
    llm_temperature: float = 0.7
    llm_timeout_seconds: float = Field(default=120, gt=0)
    prompt_version: str = "reading_v5"

    session_idle_minutes: int = Field(default=30, gt=0)
    rate_limit_per_minute: int = Field(default=30, gt=0)
    crisis_use_llm: bool = False

    wechat_app_id: str = "wx1bbb9d7ad831d2e6"
    wechat_app_secret: str = ""
    jwt_secret: str = "dev-only-change-me-please-use-32b"
    jwt_days: int = Field(default=7, gt=0)
    deck_key: str = ""
    douyin_app_id: str = ""
    douyin_app_secret: str = ""
    cors_origins: list[str] = ["https://localhost", "http://localhost"]

    langfuse_enabled: bool = False
    langfuse_public_key: str = ""
    langfuse_secret_key: str = ""
    langfuse_host: str = "http://127.0.0.1:3000"


@lru_cache
def get_settings() -> Settings:
    return Settings()
