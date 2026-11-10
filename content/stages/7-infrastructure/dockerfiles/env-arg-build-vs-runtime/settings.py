"""Read and validate the lesson's nonsecret runtime settings."""

import os
from collections.abc import Mapping


def read_settings(env: Mapping[str, str]) -> tuple[str, int]:
    level = env.get("LOG_LEVEL", "info")
    if level not in {"debug", "info", "warning", "error"}:
        raise ValueError("LOG_LEVEL must be debug, info, warning, or error")
    raw_workers = env.get("WORKERS", "2")
    try:
        workers = int(raw_workers)
    except ValueError:
        raise ValueError("WORKERS must be an integer from 1 to 8") from None
    if not 1 <= workers <= 8:
        raise ValueError("WORKERS must be an integer from 1 to 8")
    return level, workers


if __name__ == "__main__":
    log_level, worker_count = read_settings(os.environ)
    print(f"LOG_LEVEL={log_level} WORKERS={worker_count}")
