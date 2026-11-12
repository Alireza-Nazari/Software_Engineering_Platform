import argparse
import json

from rich import box
from rich.console import Console
from rich.table import Table
from rich.text import Text


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--json", action="store_true", dest="as_json")
    args = parser.parse_args()
    records = [("alpha.py", 12), ("beta.py", 7)]
    if args.as_json:
        payload = [{"name": name, "bytes": size} for name, size in records]
        print(json.dumps(payload))
    else:
        table = Table(box=box.ASCII)
        table.add_column("File")
        table.add_column("Bytes", justify="right")
        for name, size in records:
            table.add_row(Text(name), str(size))
        Console().print(table)
    Console(stderr=True, highlight=False).print(f"Reported {len(records)} files")


if __name__ == "__main__":
    main()
