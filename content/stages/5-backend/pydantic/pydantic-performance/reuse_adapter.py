from pydantic import TypeAdapter

integers = TypeAdapter(list[int])
first = integers.validate_python(["2", "5"])
second = integers.validate_python(["9"])
print(first, second)
print(first is second)
print(integers.core_schema)
print(type(integers.validator).__name__)
