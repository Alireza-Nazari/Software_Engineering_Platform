from concurrent.futures import ThreadPoolExecutor, as_completed
from threading import Event


def normalize(name: str) -> str:
    return name.upper()


release_slow = Event()


def finish(name: str) -> str:
    if name == "slow":
        release_slow.wait()
    return name.upper()


with ThreadPoolExecutor(max_workers=2) as pool:
    print("map:", list(pool.map(normalize, ["slow", "fast"])))
    jobs = {pool.submit(finish, name): name for name in ["slow", "fast"]}
    try:
        for future in as_completed(jobs):
            print(jobs[future], future.result())
            if jobs[future] == "fast":
                release_slow.set()
    finally:
        release_slow.set()
