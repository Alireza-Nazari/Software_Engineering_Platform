import io
import tarfile
from hashlib import sha256

PAYLOAD = b'print("hello")\n'

def archive(timestamp: int) -> bytes:
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode="w", format=tarfile.USTAR_FORMAT) as tar:
        entry = tarfile.TarInfo("app.py")
        entry.size = len(PAYLOAD)
        entry.mode = 0o644
        entry.mtime = timestamp
        tar.addfile(entry, io.BytesIO(PAYLOAD))
    return output.getvalue()

def inspect(data: bytes) -> tuple[bytes, int]:
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:") as tar:
        member = tar.getmember("app.py")
        stream = tar.extractfile(member)
        assert stream is not None
        return stream.read(), int(member.mtime)

first = archive(100)
second = archive(200)
print("same file bytes:", inspect(first)[0] == inspect(second)[0])
print("same archive hash:", sha256(first).digest() == sha256(second).digest())
print("timestamps:", inspect(first)[1], inspect(second)[1])
fixed_first = archive(100)
fixed_second = archive(100)
print("fixed archive equal:", fixed_first == fixed_second)
