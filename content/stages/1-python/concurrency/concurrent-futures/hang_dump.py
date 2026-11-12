import faulthandler
from concurrent.futures import ThreadPoolExecutor
from threading import Event

faulthandler.dump_traceback_later(0.5, exit=False)
release = Event()


def hold() -> None:
    release.wait()


with ThreadPoolExecutor(max_workers=1) as pool:
    future = pool.submit(hold)
    try:
        future.result(timeout=1)
    except TimeoutError:
        print("gave up waiting")
    finally:
        release.set()
