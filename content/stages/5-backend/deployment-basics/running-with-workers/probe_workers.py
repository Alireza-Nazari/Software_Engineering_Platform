"""Make twelve new HTTP connections to an already-running ASGI lab server."""

import json
from urllib.request import urlopen


def main() -> None:
    for _ in range(12):
        with urlopen("http://127.0.0.1:8000/", timeout=3) as response:
            payload = json.load(response)
            print(f"pid={payload['pid']} visits={payload['visits']}")


if __name__ == "__main__":
    main()
