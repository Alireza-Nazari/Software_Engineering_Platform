import json
import platform
from collections.abc import Callable
from timeit import repeat

import pydantic
import pydantic_core
from pydantic import BaseModel, Field, TypeAdapter


class Reading(BaseModel):
    quantity: int = Field(gt=0)
    label: str


DATA = [{"quantity": "7", "label": "crate"} for _ in range(50)]
RAW = json.dumps(DATA).encode()
READINGS = TypeAdapter(list[Reading])


def rebuilt_python() -> list[Reading]:
    return TypeAdapter(list[Reading]).validate_python(DATA)


def reused_python() -> list[Reading]:
    return READINGS.validate_python(DATA)


def direct_json() -> list[Reading]:
    return READINGS.validate_json(RAW)


def decoded_json() -> list[Reading]:
    return READINGS.validate_python(json.loads(RAW))


def main() -> None:
    cases: list[tuple[str, Callable[[], list[Reading]]]] = [
        ("rebuild / Python", rebuilt_python),
        ("reuse / Python", reused_python),
        ("direct / JSON", direct_json),
        ("decode / JSON", decoded_json),
    ]
    expected = reused_python()
    print("Python", platform.python_version(), "Pydantic", pydantic.__version__,
          "core", pydantic_core.__version__)
    print("50 records/payload; microseconds/payload; best..worst of 5")
    for label, operation in cases:
        assert operation() == expected  # Check behavior and warm up before timing.
        seconds = repeat(operation, number=2000, repeat=5)
        micros = [value / 2000 * 1_000_000 for value in seconds]
        print(f"{label}: {min(micros):.2f}..{max(micros):.2f}")


if __name__ == "__main__":
    main()
