import errno
import os
from pathlib import Path
from tempfile import TemporaryDirectory

with TemporaryDirectory(dir=".") as directory:
    path = Path(directory) / "draft.txt"
    path.write_bytes(b"hello")
    fd = os.open(path, os.O_RDONLY)  # Deliberate bug for a writer.
    try:
        try:
            os.write(fd, b"H")
        except OSError as error:
            print("read-only descriptor:", errno.errorcode.get(error.errno or 0, "UNKNOWN"))
    finally:
        os.close(fd)

    fd = os.open(path, os.O_WRONLY)
    try:
        print("bytes written:", os.write(fd, b"H"))
    finally:
        os.close(fd)
    print(path.read_text(encoding="ascii"))
