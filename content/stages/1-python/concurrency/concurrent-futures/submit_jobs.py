from concurrent.futures import ThreadPoolExecutor


def label(number: int) -> str:
    return f"job-{number}"


with ThreadPoolExecutor(max_workers=2) as pool:
    futures = [pool.submit(label, number) for number in [3, 1, 2]]
    print([future.result() for future in futures])
