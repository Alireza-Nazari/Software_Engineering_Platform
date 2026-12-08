import httpx

from wire_fixture import peer


def count_body(client: httpx.Client, url: str, limit: int) -> int:
    if limit < 0:
        raise ValueError("negative limit")
    total = 0
    with client.stream("GET", url) as response:
        response.raise_for_status()
        for chunk in response.iter_bytes(chunk_size=4):
            total += len(chunk)
            if total > limit:
                raise ValueError("body exceeds limit")
    return total


with peer() as observed:
    timeout = httpx.Timeout(connect=1.0, read=2.0, write=2.0, pool=0.5)
    limits = httpx.Limits(max_connections=2, max_keepalive_connections=2)
    with httpx.Client(timeout=timeout, limits=limits, trust_env=False) as client:
        print("bytes:", count_body(client, f"{observed.base_url}/blob", 10))
        try:
            count_body(client, f"{observed.base_url}/blob", 7)
        except ValueError as error:
            print("rejected:", error)
        response = client.get(f"{observed.base_url}/status")
        response.raise_for_status()
        print("usable:", response.status_code)
