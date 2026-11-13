import os
from pathlib import Path
from tempfile import TemporaryDirectory

with TemporaryDirectory(dir=".") as directory:
    path = Path(directory) / "draft.txt"
    path.write_bytes(b"hello")
    before = os.getpid()
    fd = os.open(path, os.O_RDONLY)
    try:
        data = os.read(fd, 5)
    finally:
        os.close(fd)
    print(data)
    print("same caller PID:", os.getpid() == before)
