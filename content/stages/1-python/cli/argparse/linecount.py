"""Count lines in UTF-8 files with a small, testable command-line interface."""

import argparse
import json
import sys
from pathlib import Path


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="linecount",
        description="Count lines in UTF-8 text files.",
        allow_abbrev=False,
    )
    parser.add_argument("paths", nargs="+", type=Path, help="files to read")
    parser.add_argument(
        "--nonempty", action="store_true", help="skip whitespace-only lines"
    )
    parser.add_argument("--format", choices=("text", "json"), default="text")
    return parser


def count_lines(path: Path, nonempty: bool) -> int:
    with path.open(encoding="utf-8") as stream:
        return sum(1 for line in stream if not nonempty or line.strip())


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    paths: list[Path] = args.paths
    nonempty: bool = args.nonempty
    counts: list[int] = []
    for path in paths:
        try:
            counts.append(count_lines(path, nonempty))
        except (OSError, UnicodeError) as exc:
            print(f"linecount: {path}: {exc}", file=sys.stderr)
            return 1
    # Publish results only after every input has been read successfully.
    if args.format == "json":
        print(json.dumps(counts))
    else:
        for path, count in zip(paths, counts):
            print(f"{path}: {count}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
