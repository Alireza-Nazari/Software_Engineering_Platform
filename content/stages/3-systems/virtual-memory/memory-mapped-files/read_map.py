import mmap
from pathlib import Path
from tempfile import TemporaryDirectory

with TemporaryDirectory() as directory:
    path = Path(directory) / "colors.bin"
    path.write_bytes(b"red\ngreen\nblue\n")
    with path.open("rb") as file:
        with mmap.mmap(file.fileno(), 0, access=mmap.ACCESS_READ) as mapped:
            print(mapped.find(b"green"))
            print(mapped[4:9])
            print(mapped[4])
