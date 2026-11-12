import mmap
from pathlib import Path
from tempfile import TemporaryDirectory

with TemporaryDirectory() as directory:
    path = Path(directory) / "counter.bin"
    path.write_bytes(b"count=007\n")
    with path.open("r+b") as file:
        with mmap.mmap(file.fileno(), 0, access=mmap.ACCESS_WRITE) as mapped:
            mapped[6:9] = b"008"
            mapped.flush()
    print(path.read_bytes())
