from typing import get_args, get_origin

def total(values: list[int]) -> int:
    return sum(values)

print(total.__annotations__["values"])
print(total.__annotations__["return"].__name__)
print(get_origin(list[int]) is list)
print(get_args(list[int]) == (int,))
values: list[int] = [2, 4]
print(type(values).__name__)
