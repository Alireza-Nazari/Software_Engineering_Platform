"""Configuration boundary shared by the app and its process server."""

from collections.abc import Mapping
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    environment: str
    port: int
    greeting: str


def load_settings(env: Mapping[str, str]) -> Settings:
    environment = env.get("APP_ENV", "")
    if environment not in {"staging", "production"}:
        raise ValueError("APP_ENV must be staging or production")
    raw_port = env.get("PORT", "8080")
    if not raw_port.isascii() or not raw_port.isdecimal():
        raise ValueError("PORT must be an integer from 1 through 65535")
    digits = raw_port.lstrip("0") or "0"
    if len(digits) > 5:
        raise ValueError("PORT must be an integer from 1 through 65535")
    port = int(digits)
    if not 1 <= port <= 65535:
        raise ValueError("PORT must be an integer from 1 through 65535")
    return Settings(environment, port, env.get("GREETING", "Hello"))
