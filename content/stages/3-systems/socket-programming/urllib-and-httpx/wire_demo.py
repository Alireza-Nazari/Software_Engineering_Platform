import httpx
from urllib.request import ProxyHandler, build_opener

from wire_fixture import peer


with peer() as observed:
    url = f"{observed.base_url}/status"
    with build_opener(ProxyHandler({})).open(url, timeout=2.0) as reply:
        reply.read()
    with httpx.Client(timeout=2.0, trust_env=False) as client:
        client.get(url).raise_for_status()
    for name, lines in zip(("urllib", "httpx"), observed.raw):
        print(f"--- {name} ---")
        for line in lines:
            print(line.replace(observed.base_url.removeprefix("http://"), "HOST:PORT"))
