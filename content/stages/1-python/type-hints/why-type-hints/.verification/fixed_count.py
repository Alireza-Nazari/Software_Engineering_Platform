def double_count(count: int) -> int:
    return count * 2

raw_count: str = "3"
count = int(raw_count)
result = double_count(count)
print(result)
print(type(result).__name__)
