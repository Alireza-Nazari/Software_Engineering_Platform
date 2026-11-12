"""Read and validate configuration without a web server."""

import os
from unittest.mock import patch

from pydantic import Field, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="ACADEMY_")
    page_size: int = Field(default=20, ge=1, le=100)


with patch.dict(os.environ, {"ACADEMY_PAGE_SIZE": "12"}, clear=True):
    settings = Settings()
    print(settings.page_size, type(settings.page_size).__name__)
    os.environ["ACADEMY_PAGE_SIZE"] = "0"
    try:
        Settings()
    except ValidationError as error:
        problem = error.errors(include_input=False)[0]
        print(problem["loc"][0], problem["type"])
