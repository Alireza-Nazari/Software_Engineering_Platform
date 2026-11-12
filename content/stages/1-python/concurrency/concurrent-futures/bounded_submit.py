from concurrent.futures import FIRST_COMPLETED, Future, ThreadPoolExecutor, wait


def square(number: int) -> int:
    return number * number


LIMIT = 4
results: list[int] = []
pending: set[Future[int]] = set()
peak = 0

with ThreadPoolExecutor(max_workers=2) as pool:
    for number in range(10):
        if len(pending) >= LIMIT:
            finished, pending = wait(pending, return_when=FIRST_COMPLETED)
            results.extend(future.result() for future in finished)
        pending.add(pool.submit(square, number))
        peak = max(peak, len(pending))
    finished, pending = wait(pending)
    results.extend(future.result() for future in finished)

print("peak outstanding:", peak)
print(sorted(results))
