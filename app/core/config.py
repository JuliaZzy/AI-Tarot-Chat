from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    llm_base_url: str = "http://localhost:11434"
    llm_model: str = "qwen2.5:3b"
    embed_model: str = "bge-m3"
    llm_num_ctx: int = Field(default=8192, gt=0)
    llm_max_concurrency: int = Field(default=1, gt=0)
    llm_temperature: float = 0.7
    llm_timeout_seconds: float = Field(default=120, gt=0)
    llm_keep_alive: str = "30m"


@lru_cache
def get_settings() -> Settings:
    return Settings()
