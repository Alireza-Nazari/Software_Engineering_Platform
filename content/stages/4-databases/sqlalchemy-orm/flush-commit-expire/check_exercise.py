"""Run the lesson's zero-argument test functions from a saved exercise file."""

import argparse
import runpy


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", help="Python file containing your code and its tests")
    args = parser.parse_args()
    namespace = runpy.run_path(args.path)
    names = sorted(
        name for name, value in namespace.items()
        if name.startswith("test_") and callable(value)
    )
    if not names:
        parser.error("no test_* functions found; paste the exercise tests below your code")
    failures = 0
    for name in names:
        try:
            namespace[name]()
        except Exception as error:
            failures += 1
            print(f"FAIL {name}: {type(error).__name__}: {error}")
        else:
            print(f"PASS {name}")
    print(f"{len(names) - failures}/{len(names)} tests passed")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
