"""Startup configuration; all demo tokens are deliberately fake."""

from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import dotenv_values


@dataclass(frozen=True)
class Settings:
    environment: str
    port: int
    debug: bool
    token: str = field(repr=False)


def parse_bool(raw: str) -> bool:
    value = raw.strip().lower()
    if value in {"true", "1"}:
        return True
    if value in {"false", "0"}:
        return False
    raise ValueError("ACADEMY_DEBUG must be true, false, 1, or 0")


def parse_port(raw: str) -> int:
    value = raw.strip()
    if not value.isascii() or not value.isdecimal():
        raise ValueError("ACADEMY_PORT must be an integer from 1 to 65535")
    # Reject oversized input before int() can produce its own diagnostic.
    if len(value) > 5 or not 1 <= int(value) <= 65535:
        raise ValueError("ACADEMY_PORT must be an integer from 1 to 65535")
    return int(value)


def load_settings(
    environ: Mapping[str, str], dotenv_path: Path | None = None
) -> Settings:
    environment = environ.get("ACADEMY_ENV")
    ports = {"development": "8000", "test": "8001", "production": "8080"}
    if environment is None or environment not in ports:
        raise ValueError("ACADEMY_ENV must be development, test, or production")

    local: dict[str, str] = {}
    if dotenv_path is not None:
        if environment != "development":
            raise ValueError("local dotenv files are allowed only in development")
        if not dotenv_path.is_file():
            raise ValueError("local dotenv file is missing")
        for key, value in dotenv_values(dotenv_path, interpolate=False).items():
            if value is None:
                raise ValueError("local dotenv entries must use NAME=value")
            local[key] = value

    raw = {
        "ACADEMY_PORT": ports[environment],
        "ACADEMY_DEBUG": "false",
        **local,
        **environ,
    }
    port = parse_port(raw["ACADEMY_PORT"])
    debug = parse_bool(raw["ACADEMY_DEBUG"])
    token = raw.get("ACADEMY_TOKEN")
    if token is None or not token.strip():
        raise ValueError("ACADEMY_TOKEN is required and must not be blank")
    if environment == "production" and debug:
        raise ValueError("ACADEMY_DEBUG must be false in production")
    return Settings(environment, port, debug, token)


def main() -> None:
    import os

    try:
        settings = load_settings(os.environ)
    except ValueError as error:
        raise SystemExit(f"Configuration error: {error}") from None
    print(settings)
    print("token configured:", bool(settings.token))


if __name__ == "__main__":
    main()
