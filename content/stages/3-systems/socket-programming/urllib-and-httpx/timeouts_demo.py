import httpx

from wire_fixture import peer


with peer() as observed:
    timeout = httpx.Timeout(2.0, pool=0.05)
    limits = httpx.Limits(max_connections=1, max_keepalive_connections=1)
    with httpx.Client(timeout=timeout, limits=limits, trust_env=False) as client:
        with client.stream("GET", f"{observed.base_url}/blob") as held:
            held.raise_for_status()
            # The unread response occupies the only pool slot.
            try:
                client.get(f"{observed.base_url}/status")
            except httpx.PoolTimeout:
                print("blocked: PoolTimeout")
            print("requests at peer:", len(observed.requests))
            held.read()
        response = client.get(f"{observed.base_url}/status")
        response.raise_for_status()
        print("after release:", response.status_code)
    print("connections:", observed.connections)
