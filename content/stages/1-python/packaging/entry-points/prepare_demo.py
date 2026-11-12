"""Create the lesson's demo project in the current directory, without overwriting it.

Run from an empty scratch folder: python3 path/to/prepare_demo.py
"""

import sys

from pathlib import Path
from textwrap import dedent


FILES = {
    "pyproject.toml": '''\
        [build-system]
        requires = ["setuptools==81.0.0"]
        build-backend = "setuptools.build_meta"

        [project]
        name = "sea-entry-demo"
        version = "0.1.0"
        requires-python = ">=3.13"

        [project.scripts]
        sea-greet = "sea_greet.cli:main"

        [project.entry-points."sea_entry_demo.formatters"]
        upper = "sea_greet.formatters:uppercase"

        [tool.setuptools.packages.find]
        where = ["src"]
        ''',
    "src/sea_greet/__init__.py": '''\
        """Greeting example for the entry-points lesson."""
        ''',
    "src/sea_greet/cli.py": '''\
        import argparse


        def greeting(name: str) -> str:
            return f"Hello, {name}!"


        def run(argv: list[str] | None = None) -> int:
            parser = argparse.ArgumentParser(prog="sea-greet")
            parser.add_argument("name")
            args = parser.parse_args(argv)
            print(greeting(args.name))
            return 0


        def main() -> int:
            return run()
        ''',
    "src/sea_greet/__main__.py": '''\
        from .cli import main


        if __name__ == "__main__":
            raise SystemExit(main())
        ''',
    "src/sea_greet/formatters.py": '''\
        def uppercase(text: str) -> str:
            return text.upper()
        ''',
}


def main() -> None:
    destination = Path.cwd() / "entry_demo"
    try:
        destination.mkdir()
    except FileExistsError:
        print("entry_demo already exists; not overwriting.")
        sys.exit(1)
    for relative, source in FILES.items():
        target = destination / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(dedent(source), encoding="utf-8")
    print("Created entry_demo (5 files).")


if __name__ == "__main__":
    main()
