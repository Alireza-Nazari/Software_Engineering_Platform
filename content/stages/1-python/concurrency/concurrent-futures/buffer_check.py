from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from itertools import count

seen = 0


def source() -> Iterator[int]:
    global seen
    for number in count():
        seen += 1
        yield number


with ThreadPoolExecutor(max_workers=2) as pool:
    it = pool.map(abs, source(), buffersize=4)
    print(next(it), next(it))
    print("read ahead at most:", seen)
