from typing import Annotated

from pydantic import AfterValidator, Field, TypeAdapter, ValidationError

calls = 0


def positive(value: int) -> int:
    global calls
    calls += 1  # Instrumentation for this experiment, not application state.
    if value <= 0:
        raise ValueError("must be positive")
    return value


PythonPositive = Annotated[int, AfterValidator(positive)]
CorePositive = Annotated[int, Field(gt=0)]
python_checks = TypeAdapter(list[PythonPositive])
core_checks = TypeAdapter(list[CorePositive])

print(python_checks.validate_python(["2", 3, 4]))
print("Python calls:", calls)
print(core_checks.validate_python(["2", 3, 4]))
print("Python calls:", calls)
for adapter in (python_checks, core_checks):
    try:
        adapter.validate_python([0])
    except ValidationError as error:
        first = error.errors()[0]
        print("zero rejected:", first["type"], "|", first["msg"])
