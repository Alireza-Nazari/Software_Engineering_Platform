"""Demonstrate the Linux file-fsync, replace, directory-fsync protocol.

The calls also run on the author's macOS volume, but that run checks control
flow only. It does not establish a macOS power-loss durability contract.
Requires an existing, trusted parent directory and a single writer.
"""

import os
from pathlib import Path
from tempfile import NamedTemporaryFile, TemporaryDirectory


def replace_snapshot(target: Path, payload: bytes) -> None:
    temporary: Path | None = None
    directory_fd = os.open(target.parent, os.O_RDONLY)
    try:
        with NamedTemporaryFile(
            mode="wb", dir=target.parent, prefix=".snapshot-", delete=False
        ) as stream:
            temporary = Path(stream.name)
            stream.write(payload)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, target)
        temporary = None  # The temporary name no longer exists.
        os.fsync(directory_fd)
    finally:
        try:
            if temporary is not None:
                temporary.unlink(missing_ok=True)
        finally:
            os.close(directory_fd)


def main() -> None:
    with TemporaryDirectory(dir=Path(__file__).parent) as scratch:
        target = Path(scratch) / "settings.json"
        replace_snapshot(target, b'{"theme":"light"}\n')
        replace_snapshot(target, b'{"theme":"dark"}\n')
        print("Sync calls completed")
        print(target.read_text(encoding="utf-8").strip())
        print("Temporary files:", len(list(target.parent.glob(".snapshot-*"))))


if __name__ == "__main__":
    main()
