from time import perf_counter


def score(limit: int) -> int:
    return sum(number * number for number in range(limit))


def run_all() -> list[int]:
    return [score(1_000_000) for _ in range(4)]


timings = []
for _ in range(3):
    start = perf_counter()
    result = run_all()
    timings.append(perf_counter() - start)

print(result[0])
print(f"best of 3: {min(timings):.1f} s")
