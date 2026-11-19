"""Run the macOS temp-file full sync, replacement and directory sync sequence."""

import fcntl
import os
import sys
from pathlib import Path
from tempfile import NamedTemporaryFile, TemporaryDirectory


def main() -> None:
    if sys.platform != "darwin":
        raise SystemExit("Run this example on macOS.")
    with TemporaryDirectory(dir=Path(__file__).parent) as scratch:
        target = Path(scratch) / "settings.json"
        directory_fd = os.open(target.parent, os.O_RDONLY)
        try:
            with NamedTemporaryFile(
                mode="wb", dir=target.parent, prefix=".snapshot-", delete=False
            ) as stream:
                temporary = Path(stream.name)
                stream.write(b'{"theme":"dark"}\n')
                stream.flush()
                fcntl.fcntl(stream.fileno(), fcntl.F_FULLFSYNC)
            os.replace(temporary, target)
            os.fsync(directory_fd)
            print("F_FULLFSYNC, replace and directory fsync completed")
            print(target.read_text(encoding="utf-8").strip())
        finally:
            os.close(directory_fd)
        # TemporaryDirectory removes this demonstration's files, even on error.


if __name__ == "__main__":
    main()
