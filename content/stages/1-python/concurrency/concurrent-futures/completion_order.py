from concurrent.futures import ThreadPoolExecutor, as_completed
from threading import Event, Thread

release_a = Event()
b_done = Event()


def work(name: str) -> str:
    if name == "A":
        release_a.wait()
    else:
        b_done.set()
    return name.lower()


def release_after_b() -> None:
    b_done.wait()
    print("B has finished; map has yielded nothing")
    release_a.set()


def map_demo() -> None:
    with ThreadPoolExecutor(max_workers=2) as pool:
        Thread(target=release_after_b).start()
        for value in pool.map(work, ["A", "B"]):
            print("map yielded:", value)


def as_completed_demo() -> None:
    release_a.clear()
    b_done.clear()
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs = {pool.submit(work, name): name for name in ["A", "B"]}
        try:
            b_done.wait()
            print("B has finished; A is still held")
            for future in as_completed(jobs):
                print("as_completed yielded:", jobs[future], future.result())
                release_a.set()
        finally:
            release_a.set()


map_demo()
as_completed_demo()
