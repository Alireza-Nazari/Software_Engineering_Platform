import mmap
from pathlib import Path
from tempfile import TemporaryDirectory

with TemporaryDirectory() as directory:
    path = Path(directory) / "window.bin"
    granularity = mmap.ALLOCATIONGRANULARITY
    path.write_bytes(b"." * granularity + b"prefix:VALUE:end")
    start = granularity + 7
    count = 5
    base = start - start % granularity
    delta = start - base
    with path.open("rb") as file:
        with mmap.mmap(
            file.fileno(), delta + count,
            access=mmap.ACCESS_READ, offset=base,
        ) as mapped:
            print(delta, len(mapped))
            print(mapped[delta:delta + count])
