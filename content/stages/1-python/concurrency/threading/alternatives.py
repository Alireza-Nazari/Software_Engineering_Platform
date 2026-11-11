from concurrent.futures import ThreadPoolExecutor
from time import sleep


def read_response(job: str) -> int:
    sleep(0.01)  # Offline stand-in for waiting on a remote response.
    return int(job)


def describe(job: str) -> str:
    try:
        return f"value={read_response(job)}"
    except ValueError:
        return "invalid integer"


def import_sequential(jobs: list[str]) -> list[str]:
    return [describe(job) for job in jobs]


def import_with_pool(jobs: list[str]) -> list[str]:
    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(describe, jobs))


if __name__ == "__main__":
    batch = ["10", "bad", "30"]
    print(import_sequential(batch))
    print(import_with_pool(batch))
