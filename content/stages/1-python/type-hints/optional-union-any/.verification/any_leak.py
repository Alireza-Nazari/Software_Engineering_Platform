from typing import Any

def legacy_name() -> Any:
    return 7

name: str = legacy_name()
print(type(name).__name__)
try:
    print(name.upper())
except AttributeError:
    print("No uppercase method")
