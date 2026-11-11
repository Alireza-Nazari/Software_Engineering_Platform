from concurrent.futures import ThreadPoolExecutor


def parse_count(text: str) -> int:
    if not text.isdecimal():
        raise ValueError("count must contain digits")
    return int(text)


with ThreadPoolExecutor(max_workers=1) as pool:
    failed = pool.submit(parse_count, "many")

print("done:", failed.done())
try:
    print(failed.result())
except ValueError as error:
    print("observed:", error)
