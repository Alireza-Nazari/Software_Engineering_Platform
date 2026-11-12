import mmap
from pathlib import Path
from tempfile import TemporaryDirectory

with TemporaryDirectory() as directory:
    path = Path(directory) / "mode.bin"
    for label, mode in [("copy", mmap.ACCESS_COPY), ("shared", mmap.ACCESS_WRITE)]:
        path.write_bytes(b"cat")
        with path.open("r+b") as file:
            with mmap.mmap(file.fileno(), 0, access=mode) as mapped:
                mapped[0:1] = b"b"
                mapped.flush()
                print(label, "mapping:", mapped[:])
        print(label, "file:", path.read_bytes())
