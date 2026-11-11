"""Deterministic integration checks; run from beside app.py."""

import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient
from pydantic import SecretStr, ValidationError

from app import app
from config import Settings, get_settings


def override_settings() -> Settings:
    return Settings(
        service_name="Test catalog", page_size=3,
        api_token=SecretStr("test-only"), _env_file=None,
    )


def main() -> None:
    # Isolate this standalone check from the developer's shell and local .env.
    with TemporaryDirectory() as directory:
        previous = Path.cwd()
        os.chdir(directory)
        try:
            with patch.dict(os.environ, {"ACADEMY_API_TOKEN": "local-only"}, clear=True):
                Path(".env").write_text("ACADEMY_PAGE_SIZE=7\n", encoding="utf-8")
                assert Settings().page_size == 7
                os.environ["ACADEMY_PAGE_SIZE"] = "9"
                assert Settings().page_size == 9
                assert Settings(page_size=4).page_size == 4
                print("priority: file=7 environment=9 explicit=4")

                get_settings.cache_clear()
                with TestClient(app) as client:
                    response = client.get("/info")
                    assert response.status_code == 200
                    assert response.json() == {"service_name": "Catalog", "page_size": 9}
                    print(response.status_code, response.json())
                    app.dependency_overrides[get_settings] = override_settings
                    try:
                        response = client.get("/info")
                        assert response.json() == {"service_name": "Test catalog", "page_size": 3}
                        assert get_settings().page_size == 9
                        print(response.status_code, response.json())
                    finally:
                        app.dependency_overrides.pop(get_settings, None)
                    assert client.get("/info").json()["page_size"] == 9
                    print("override removed; original settings restored")

                get_settings.cache_clear()
                del os.environ["ACADEMY_API_TOKEN"]
                app.dependency_overrides[get_settings] = override_settings
                try:
                    with TestClient(app):
                        raise AssertionError("Startup should fail")
                except ValidationError as error:
                    assert error.errors(include_input=False)[0]["loc"] == ("api_token",)
                    print("startup rejected missing api_token")
        finally:
            app.dependency_overrides.pop(get_settings, None)
            get_settings.cache_clear()
            os.chdir(previous)


if __name__ == "__main__":
    main()
