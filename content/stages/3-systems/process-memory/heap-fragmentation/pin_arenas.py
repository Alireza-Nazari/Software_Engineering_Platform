"""Show survivors pinning pymalloc arenas on native CPython 3.13 (terminal only)."""

import gc
import os
import re
import sys
import tempfile


def arenas_in_use() -> int:
    """Read pymalloc's 'arenas allocated current' counter (printed to stderr)."""
    saved = os.dup(2)
    with tempfile.TemporaryFile() as sink:
        os.dup2(sink.fileno(), 2)
        try:
            sys._debugmallocstats()
        finally:
            os.dup2(saved, 2)
            os.close(saved)
        sink.seek(0)
        text = sink.read().decode()
    match = re.search(r"# arenas allocated current\s*=\s*([\d,]+)", text)
    if match is None:
        raise RuntimeError("pymalloc statistics not available (PYTHONMALLOC=malloc or a debug hook disables it)")
    return int(match.group(1).replace(",", ""))


def main() -> None:
    objects = [str(i) * 5 for i in range(1_000_000)]
    blocks_before = sys.getallocatedblocks()
    arenas_before = arenas_in_use()

    survivors = objects[::100]   # keep every 100th object
    del objects                  # release the other 99 percent
    gc.collect()

    blocks_after = sys.getallocatedblocks()
    arenas_after = arenas_in_use()
    print("live blocks fell below 5 percent:", blocks_after < blocks_before * 0.05)
    print("arenas still above 50 percent:", arenas_after > arenas_before * 0.5)
    print("survivors kept:", len(survivors))


if __name__ == "__main__":
    main()
