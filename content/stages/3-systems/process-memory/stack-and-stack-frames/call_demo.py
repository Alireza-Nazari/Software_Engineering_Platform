def add_one(value: int) -> int:
    result = value + 1
    return result


def total() -> int:
    value = 10
    extra = add_one(2)
    return value + extra


answer = total()
print(answer)
