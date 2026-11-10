"""Compare lax and strict integer admission with Pydantic 2.13.4."""

from pydantic import TypeAdapter, ValidationError

adapter = TypeAdapter(int)
values: list[object] = [8, "8", 8.0, 8.5, True]
for value in values:
    results: list[str] = []
    for strict in (False, True):
        try:
            results.append(str(adapter.validate_python(value, strict=strict)))
        except ValidationError as error:
            results.append(error.errors()[0]["type"])
    print(repr(value), *results)
