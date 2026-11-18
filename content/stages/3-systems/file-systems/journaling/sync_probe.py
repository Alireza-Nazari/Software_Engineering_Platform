"""Exercise flush and fsync without claiming to simulate power loss."""

import os
from pathlib import Path
from tempfile import TemporaryFile


def main() -> None:
    with TemporaryFile(mode="w+b", dir=Path(__file__).resolve().parent) as file:
        file.write(b"draft v2\n")
        file.flush()
        os.fsync(file.fileno())
        file.seek(0)
        print("read back:", file.read().decode("utf-8").strip())


if __name__ == "__main__":
    main()
