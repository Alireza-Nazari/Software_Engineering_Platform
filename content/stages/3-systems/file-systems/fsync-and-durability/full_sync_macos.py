"""Request the macOS drive-cache flush for an already-open regular file."""

import fcntl
import sys
from pathlib import Path
from tempfile import TemporaryDirectory


def main() -> None:
    if sys.platform != "darwin":
        raise SystemExit("Run this example on macOS.")
    with TemporaryDirectory(dir=Path(__file__).parent) as scratch:
        target = Path(scratch) / "receipt.txt"
        with target.open("w", encoding="utf-8") as stream:
            stream.write("paid\n")
            stream.flush()
            fcntl.fcntl(stream.fileno(), fcntl.F_FULLFSYNC)
            print("F_FULLFSYNC returned successfully")


if __name__ == "__main__":
    main()
