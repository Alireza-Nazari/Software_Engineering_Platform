"""Validated application configuration and its cached provider."""

from functools import lru_cache

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="ACADEMY_", env_file=".env", env_file_encoding="utf-8",
        frozen=True,
    )

    service_name: str = "Catalog"
    page_size: int = Field(default=20, ge=1, le=100)
    api_token: SecretStr


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
