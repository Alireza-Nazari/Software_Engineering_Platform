import runpy
import sys
from collections.abc import Callable

namespace = runpy.run_path("answer.py")
tests: list[Callable[[], None]] = []
for name, value in namespace.items():
    if name.startswith("test_") and callable(value):
        tests.append(value)
if not tests:
    sys.exit("No tests found")
for test in tests:
    test()
print("All tests passed")
