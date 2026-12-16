"""Validate the lesson's CSV contract before any database writes.

Usage: python3 preflight.py DIRECTORY_CONTAINING_PEOPLE_AND_KNOWS_CSV
This small-file checker keeps both files and their IDs in memory.
It is not a bulk-data validator.
"""

import csv
import sys
from pathlib import Path


def read_rows(path: Path, header: list[str]) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as source:
        reader = csv.reader(source, strict=True)
        if next(reader, None) != header:
            raise ValueError(f"{path.name}: unexpected header")
        rows: list[dict[str, str]] = []
        for values in reader:
            if len(values) != len(header):
                # line_num includes physical lines inside quoted fields.
                raise ValueError(f"{path.name}:{reader.line_num}: wrong field count")
            rows.append(dict(zip(header, values, strict=True)))
        return rows


def require_text(value: str) -> str:
    if not value or value != value.strip():
        raise ValueError("blank or padded text")
    return value


def year(value: str) -> int:
    if len(value) != 4 or not value.isascii() or not value.isdigit():
        raise ValueError("year must contain four ASCII digits")
    return int(value)


def validate(people: list[dict[str, str]], links: list[dict[str, str]]) -> tuple[int, int]:
    ids: set[str] = set()
    for row in people:
        person_id = require_text(row["person_id"])
        require_text(row["name"])
        year(row["born"])
        if person_id in ids:
            raise ValueError(f"duplicate person_id: {person_id}")
        ids.add(person_id)

    pairs: set[tuple[str, str]] = set()
    for row in links:
        start = require_text(row["from_id"])
        end = require_text(row["to_id"])
        year(row["since"])
        if start not in ids or end not in ids:
            raise ValueError(f"missing endpoint: {start} -> {end}")
        pair = (start, end)
        if pair in pairs:
            raise ValueError(f"duplicate relationship: {start} -> {end}")
        pairs.add(pair)
    return len(ids), len(pairs)


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: python3 preflight.py CSV_DIRECTORY")
    directory = Path(sys.argv[1])
    people = read_rows(directory / "people.csv", ["person_id", "name", "born"])
    links = read_rows(directory / "knows.csv", ["from_id", "to_id", "since"])
    people_count, link_count = validate(people, links)
    print(f"Validated {people_count} people and {link_count} relationships")


if __name__ == "__main__":
    main()
