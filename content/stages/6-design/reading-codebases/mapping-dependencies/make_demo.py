"""Create the lesson's small shop package in a directory you choose."""

import argparse
from pathlib import Path


FILES = {
    "__init__.py": '"""A tiny checkout and reporting package."""\n',
    "pricing.py": '''def total(unit_cents: int, quantity: int) -> int:
    return unit_cents * quantity
''',
    "service.py": '''from shop.pricing import total


def checkout() -> int:
    return total(1200, 2)
''',
    "api.py": '''from shop.service import checkout


def response() -> str:
    return f"total_cents={checkout()}"


if __name__ == "__main__":
    print(response())
''',
    "reporting.py": '''from shop.pricing import total


def summary() -> str:
    return f"report_cents={total(1200, 2)}"


if __name__ == "__main__":
    print(summary())
''',
}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    package = args.destination / "shop"
    package.mkdir(parents=True, exist_ok=True)
    if any((package / name).exists() for name in FILES):
        raise SystemExit("Refusing to overwrite an existing demo file.")
    for name, source in FILES.items():
        (package / name).write_text(source, encoding="utf-8")
    print("Created shop: __init__, api, pricing, reporting, service")


if __name__ == "__main__":
    main()
