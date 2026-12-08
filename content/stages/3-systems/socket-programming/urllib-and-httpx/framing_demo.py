import httpx

from wire_fixture import peer


with peer() as observed:
    with httpx.Client(timeout=2.0, trust_env=False) as client:
        try:
            with client.stream("GET", f"{observed.base_url}/short") as response:
                print("headers:", response.status_code)
                response.raise_for_status()
                response.read()
        except httpx.RemoteProtocolError:
            print("body: RemoteProtocolError")
