from urllib.error import HTTPError, URLError
from urllib.request import ProxyHandler, build_opener

import httpx

from wire_fixture import peer


with peer() as observed:
    url = f"{observed.base_url}/missing"
    opener = build_opener(ProxyHandler({}))
    try:
        with opener.open(url, timeout=2.0) as response:
            response.read()
    except HTTPError as error:
        with error:
            print("urllib status:", error.code, error.read().decode().strip())
    except URLError:
        print("urllib request failed")

    with httpx.Client(timeout=2.0, trust_env=False) as client:
        try:
            response = client.get(url)
            print("buggy success:", response.text.strip())
            response.raise_for_status()
        except httpx.HTTPStatusError as error:
            print("httpx status:", error.response.status_code)
        except httpx.RequestError:
            print("httpx request failed")
