"""Run the lesson's plain test functions without an extra test dependency."""

import runpy
import sys


def main(paths: list[str]) -> int:
    if not paths:
        raise SystemExit("Usage: python -B run_tests.py test_file.py [test_file.py]")
    passed = failed = 0
    for path in paths:
        namespace = runpy.run_path(path)
        tests = sorted(
            name for name, value in namespace.items()
            if name.startswith("test_") and callable(value)
        )
        if not tests:
            raise SystemExit(f"No test functions found in {path}")
        for name in tests:
            try:
                namespace[name]()
            except Exception as error:
                failed += 1
                print(f"FAIL {path}:{name}: {type(error).__name__}")
            else:
                passed += 1
    print(f"{passed} passed, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
