"""Observe visibility without claiming that a read proves durability."""

import os
from pathlib import Path
from tempfile import TemporaryDirectory


def main() -> None:
    with TemporaryDirectory(dir=Path(__file__).parent) as scratch:
        target = Path(scratch) / "receipt.txt"
        with target.open("w", encoding="utf-8") as stream:
            stream.write("paid\n")
            stream.flush()
            print("Before fsync:", target.read_text(encoding="utf-8").strip())
            os.fsync(stream.fileno())
            print("fsync returned successfully")
        print("After close:", target.read_text(encoding="utf-8").strip())


if __name__ == "__main__":
    main()
