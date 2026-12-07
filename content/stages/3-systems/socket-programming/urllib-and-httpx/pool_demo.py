import httpx

from wire_fixture import peer


with peer() as observed:
    with httpx.Client(timeout=2.0, trust_env=False) as client:
        for _ in range(2):
            response = client.get(
                f"{observed.base_url}/status", params={"q": "green tea"}
            )
            response.raise_for_status()
            print(response.status_code, response.text.strip())
    print("seen:", observed.requests[0][0])
    print("Connection:", observed.requests[0][1])
    print("connections:", observed.connections)
