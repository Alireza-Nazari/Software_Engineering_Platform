"""Read namespace identity and cgroup membership without changing either."""

import os
import platform
from pathlib import Path


def main() -> None:
    if platform.system() != "Linux":
        raise SystemExit("Run this inspection on Linux with /proc mounted.")

    print(f"kernel: {platform.release()}")
    print(f"pid: {os.getpid()}")
    print(f"uid: {os.getuid()}")
    print(f"hostname: {platform.node()}")
    for kind in ("pid", "mnt", "net", "uts", "user", "cgroup"):
        print(f"{kind}: {os.readlink(f'/proc/self/ns/{kind}')}")
    print("uid_map:")
    print(Path("/proc/self/uid_map").read_text().strip())
    print("cgroup membership:")
    print(Path("/proc/self/cgroup").read_text().strip())
    print("cgroup v2 mounts:")
    for line in Path("/proc/self/mountinfo").read_text().splitlines():
        if " - cgroup2 " in line:
            print(line)


if __name__ == "__main__":
    main()
