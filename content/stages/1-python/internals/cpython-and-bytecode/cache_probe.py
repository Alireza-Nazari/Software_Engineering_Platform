"""Compare a disk bytecode cache with the live module cache.

Run with CPython from any directory. Temporary files stay beside this script
and are removed when the experiment ends.
"""

import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory


def main() -> None:
    with TemporaryDirectory(dir=Path(__file__).resolve().parent) as folder:
        root = Path(folder)
        source = root / "lesson_probe.py"
        source.write_text('print("module body")\nVALUE = 7\n', encoding="utf-8")
        child_code = (
            "import sys; "
            "sys.path.insert(0, sys.argv[1]); "
            "import lesson_probe; "
            "import lesson_probe; "
            "print('value:', lesson_probe.VALUE)"
        )
        # -I ignores Python environment settings; the explicit path supplies our module.
        for label in ("first process", "second process"):
            print(label)
            result = subprocess.run(
                [sys.executable, "-I", "-c", child_code, str(root)],
                check=True, capture_output=True, text=True,
            )
            print(result.stdout, end="")
            print("disk cache:", len(list(root.glob("__pycache__/*.pyc"))) == 1)

        # Change the size AND timestamp to avoid a timestamp-cache collision.
        source.write_text('print("module body")\nVALUE = 900\n', encoding="utf-8")
        old_time = source.stat().st_mtime
        os.utime(source, (old_time + 5, old_time + 5))
        print("after source edit")
        result = subprocess.run(
            [sys.executable, "-I", "-c", child_code, str(root)],
            check=True, capture_output=True, text=True,
        )
        print(result.stdout, end="")


if __name__ == "__main__":
    main()
