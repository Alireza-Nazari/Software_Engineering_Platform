"""Probe the lesson's local HTTP server, returning a Docker health exit code."""

from urllib.error import URLError
from urllib.request import urlopen


def health_exit(status: int | None) -> int:
    """Only the endpoint's documented HTTP 200 response means success."""
    return 0 if status == 200 else 1


def main() -> int:
    try:
        with urlopen("http://127.0.0.1:8000/index.html", timeout=1) as response:
            return health_exit(response.status)
    except (URLError, OSError):
        return health_exit(None)


if __name__ == "__main__":
    raise SystemExit(main())
