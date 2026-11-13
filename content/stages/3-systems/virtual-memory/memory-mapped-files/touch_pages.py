import mmap, subprocess, os
from pathlib import Path
from tempfile import TemporaryDirectory

PAGE = mmap.PAGESIZE

def rss_kib():
    out = subprocess.run(["ps", "-o", "rss=", "-p", str(os.getpid())],
                         capture_output=True, text=True).stdout
    return int(out)

with TemporaryDirectory() as directory:
    path = Path(directory) / "big.bin"
    with path.open("wb") as f:
        f.write(b"x" * (64 * 1024 * 1024))
    with path.open("rb") as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as m:
        print("page size:", PAGE, "mapping KiB:", len(m) // 1024)
        base = rss_kib()
        print("RSS after mapping, nothing touched:", base, "KiB")
        done = 0
        for n in (1, 100, 1000):
            for i in range(done, done + n):
                m[i * PAGE]
            done += n
            print(f"after touching {done:4d} pages: RSS +{rss_kib() - base} KiB")
        before = rss_kib()
        for i in range(PAGE):
            m[done * PAGE + i]
        print(f"after reading {PAGE} more bytes inside page {done}: RSS +{rss_kib() - before} KiB")
