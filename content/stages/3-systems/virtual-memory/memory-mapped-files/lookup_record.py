import mmap
import struct
from pathlib import Path
from tempfile import TemporaryDirectory

RECORD = struct.Struct("<II")

def lookup(path: Path, index: int) -> tuple[int, int]:
    with path.open("rb") as file:
        size = file.seek(0, 2)
        if size % RECORD.size:
            raise ValueError("incomplete record")
        if not 0 <= index < size // RECORD.size:
            raise IndexError("record index out of range")
        with mmap.mmap(file.fileno(), 0, access=mmap.ACCESS_READ) as mapped:
            identifier, quantity = RECORD.unpack_from(mapped, index * RECORD.size)
            return int(identifier), int(quantity)

with TemporaryDirectory() as directory:
    path = Path(directory) / "inventory.bin"
    path.write_bytes(b"".join(RECORD.pack(i, q) for i, q in [(10, 3), (20, 9), (30, 2)]))
    print(lookup(path, 1))
    try:
        lookup(path, 3)
    except IndexError as error:
        print(error)
