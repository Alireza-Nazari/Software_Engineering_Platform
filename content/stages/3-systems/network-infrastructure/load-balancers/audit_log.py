"""Summarize the lesson's request CSV without making network connections."""

import argparse
import csv
from pathlib import Path


def summarize(path: Path) -> list[str]:
    totals: dict[str, tuple[int, int, int]] = {}
    with path.open(newline="", encoding="utf-8") as source:
        rows = csv.DictReader(source)
        if rows.fieldnames != ["backend", "status", "elapsed_ms"]:
            raise ValueError("expected columns: backend,status,elapsed_ms")
        for line, row in enumerate(rows, start=2):
            if None in row or any(value is None for value in row.values()):
                raise ValueError(f"line {line}: expected three fields")
            backend = row["backend"].strip()
            try:
                status = int(row["status"])
                elapsed = int(row["elapsed_ms"])
            except ValueError as error:
                raise ValueError(
                    f"line {line}: status and elapsed_ms must be integers"
                ) from error
            if not backend or not 200 <= status <= 599 or elapsed < 0:
                raise ValueError(f"line {line}: invalid request record")
            count, errors, duration = totals.get(backend, (0, 0, 0))
            totals[backend] = (count + 1, errors + int(status >= 500), duration + elapsed)
    result = ["backend requests errors_5xx mean_ms"]
    for backend, (count, errors, duration) in sorted(totals.items()):
        result.append(f"{backend} {count} {errors} {duration / count:.1f}")
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_path", type=Path)
    args = parser.parse_args()
    try:
        lines = summarize(args.csv_path)
    except (OSError, ValueError) as error:
        parser.exit(2, f"audit failed: {error}\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
