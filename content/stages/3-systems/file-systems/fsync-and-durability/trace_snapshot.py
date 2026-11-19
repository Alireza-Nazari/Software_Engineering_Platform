"""Observe Python call boundaries; this is not a kernel or power-loss trace."""

import os
import stat
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from replace_snapshot import replace_snapshot


def main() -> None:
    native_sync = os.fsync
    native_replace = os.replace
    with TemporaryDirectory(dir=Path(__file__).parent) as scratch:
        target = Path(scratch) / "settings.txt"
        target.write_bytes(b"old")

        def observed_sync(fd: int) -> None:
            info = os.fstat(fd)
            kind = "directory" if stat.S_ISDIR(info.st_mode) else "file"
            if kind == "file":
                print(f"Before file sync: kernel sees {info.st_size} bytes")
            native_sync(fd)
            print(f"{kind} sync returned: target={target.read_text()}")

        def observed_replace(source: Path, destination: Path) -> None:
            native_replace(source, destination)
            print(f"replace returned: target={target.read_text()}")

        with patch("os.fsync", observed_sync), patch("os.replace", observed_replace):
            replace_snapshot(target, b"new")
        print("On Linux, settings.txt is ready to acknowledge using the fsync(2) rules")


if __name__ == "__main__":
    main()
