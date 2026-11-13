import mmap, os, time

path = "/tmp/colors-demo.bin"
with open(path, "wb") as f:
    f.write(b"red\ngreen\nblue\n")
with open(path, "rb") as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as m:
    m[4]                                  # touch the page once
    print("pid", os.getpid(), "mapped", len(m), "bytes; sleeping", flush=True)
    time.sleep(20)
