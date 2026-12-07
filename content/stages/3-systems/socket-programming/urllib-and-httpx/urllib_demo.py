from urllib.parse import urlencode
from urllib.request import ProxyHandler, Request, build_opener

from wire_fixture import peer


with peer() as observed:
    opener = build_opener(ProxyHandler({}))
    query = urlencode({"q": "green tea"})
    for _ in range(2):
        request = Request(
            f"{observed.base_url}/status?{query}",
            headers={"Accept": "text/plain"},
        )
        with opener.open(request, timeout=2.0) as response:
            body: bytes = response.read()
            charset = response.headers.get_content_charset() or "utf-8"
            print(response.status, body.decode(charset).strip())
    print("seen:", observed.requests[0][0])
    print("Connection:", observed.requests[0][1])
    print("connections:", observed.connections)
