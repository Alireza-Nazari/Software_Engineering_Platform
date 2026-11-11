from concurrent.futures import CancelledError, ThreadPoolExecutor
from threading import Event


started = Event()
release = Event()


def hold_worker() -> str:
    started.set()
    release.wait()
    return "finished"


with ThreadPoolExecutor(max_workers=1) as pool:
    running = pool.submit(hold_worker)
    try:
        started.wait()
        queued = pool.submit(str, "never called")
        try:
            running.result(timeout=0)
        except TimeoutError:
            print("wait expired; job still running")
        print("cancel running:", running.cancel())
        print("cancel queued:", queued.cancel())
        try:
            queued.result()
        except CancelledError:
            print("queued job cancelled")
    finally:
        release.set()
    print(running.result())
