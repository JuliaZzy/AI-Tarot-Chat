from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://tarot:tarot@127.0.0.1:5433/tarot"
    redis_url: str = "redis://127.0.0.1:6379/0"

    llm_base_url: str = "http://127.0.0.1:11434"
    llm_model: str = "qwen2.5:3b"
    embed_model: str = "bge-m3"
    embed_on_startup: bool = True
    llm_num_ctx: int = Field(default=8192, gt=0)
    llm_max_concurrency: int = Field(default=1, gt=0)
    llm_temperature: float = 0.7
    llm_timeout_seconds: float = Field(default=120, gt=0)
    llm_keep_alive: str = "30m"
    prompt_version: str = "system_v1"

    session_idle_minutes: int = Field(default=30, gt=0)
    rate_limit_per_minute: int = Field(default=30, gt=0)
    crisis_use_llm: bool = False

    auth_required: bool = False
    local_username: str = "local"
    local_password: str = "local"
    jwt_secret: str = "dev-only-change-me-please-use-32b"
    jwt_days: int = Field(default=7, gt=0)

    langfuse_enabled: bool = False
    langfuse_public_key: str = ""
    langfuse_secret_key: str = ""
    langfuse_host: str = "http://127.0.0.1:3000"


@lru_cache
def get_settings() -> Settings:
    return Settings()
