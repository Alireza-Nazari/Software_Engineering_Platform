import mmap
from pathlib import Path
from tempfile import TemporaryDirectory

with TemporaryDirectory() as directory:
    path = Path(directory) / "mode.bin"
    path.write_bytes(b"cat")
    with path.open("rb") as file:
        with mmap.mmap(file.fileno(), 0, access=mmap.ACCESS_READ) as mapped:
            try:
                mapped[0:1] = b"b"
            except TypeError as error:
                print("TypeError:", error)
