from concurrent.futures import ThreadPoolExecutor, as_completed
from threading import Event

a_may_finish = Event()
b_done = Event()


def work(name: str) -> str:
    if name == "A":
        a_may_finish.wait()
    else:
        b_done.set()
    return name.lower()


with ThreadPoolExecutor(max_workers=2) as pool:
    jobs = {pool.submit(work, name): name for name in ["A", "B"]}
    b_done.wait()
    print("B has finished; A is still held")
    for future in as_completed(jobs):
        print("as_completed yielded:", jobs[future], future.result())
        a_may_finish.set()
