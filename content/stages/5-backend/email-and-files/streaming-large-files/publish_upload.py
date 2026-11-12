import os
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile, TemporaryDirectory
from typing import BinaryIO


def receive(source: BinaryIO, destination: Path,
            expected_size: int, limit: int,
            chunk_size: int = 65536) -> int:
    if not 0 <= expected_size <= limit or chunk_size <= 0:
        raise ValueError("invalid transfer settings")
    pending: Path | None = None
    try:
        with NamedTemporaryFile(mode="wb", dir=destination.parent,
                                prefix=".upload-", delete=False) as sink:
            pending = Path(sink.name)
            total = 0
            while chunk := source.read(chunk_size):
                if len(chunk) > limit - total:
                    raise ValueError("file too large")
                sink.write(chunk)
                total += len(chunk)
            if total != expected_size:
                raise ValueError("incomplete upload")
        # Closing the file flushes it before publication.
        os.replace(pending, destination)
        return total
    finally:
        if pending is not None:
            pending.unlink(missing_ok=True)


with TemporaryDirectory(dir=".") as directory:
    target = Path(directory) / "report.bin"
    with BytesIO(b"abcdefghij") as source:
        print("published:", receive(source, target, 10, 10, 4))
    with BytesIO(b"broken") as source:
        try:
            receive(source, target, 10, 10, 4)
        except ValueError as error:
            print(error)
    print("still valid:", target.read_bytes() == b"abcdefghij")
    print("temporary files:", len(list(target.parent.glob(".upload-*"))))
