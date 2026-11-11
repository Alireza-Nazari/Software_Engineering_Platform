"""Validate deployment settings without connecting to a backing service."""

import json
import os
import sys
from collections.abc import Mapping
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Settings:
    database_url: str = field(repr=False)
    port: int
    debug: bool


def load_settings(env: Mapping[str, str]) -> Settings:
    database_url = env.get("DATABASE_URL", "").strip()
    if not database_url:
        raise ValueError("DATABASE_URL is required")

    raw_port = env.get("PORT", "8000")
    try:
        port = int(raw_port)
    except ValueError:
        raise ValueError("PORT must be an integer") from None
    if not 1 <= port <= 65535:
        raise ValueError("PORT must be between 1 and 65535")

    raw_debug = env.get("DEBUG", "false").strip().lower()
    if raw_debug not in {"true", "false"}:
        raise ValueError("DEBUG must be true or false")
    return Settings(database_url, port, raw_debug == "true")


def main() -> int:
    try:
        settings = load_settings(os.environ)
    except ValueError as error:
        print(f"configuration error: {error}", file=sys.stderr, flush=True)
        return 2

    # Log only approved fields, never the complete settings object or environment.
    print(json.dumps({
        "event": "config_validated",
        "port": settings.port,
        "debug": settings.debug,
    }, sort_keys=True), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
