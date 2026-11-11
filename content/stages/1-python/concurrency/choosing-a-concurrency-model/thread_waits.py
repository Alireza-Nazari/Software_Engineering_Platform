from concurrent.futures import ThreadPoolExecutor
from time import sleep


def read_label(name: str) -> str:
    sleep(0.01)  # Stand-in for a blocking I/O call.
    return name.upper()


with ThreadPoolExecutor(max_workers=2) as pool:
    print(list(pool.map(read_label, ["oak", "elm", "ash"])))
