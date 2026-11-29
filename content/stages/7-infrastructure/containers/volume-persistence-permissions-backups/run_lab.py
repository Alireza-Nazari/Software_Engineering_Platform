"""Run a named terminal lab from the adjacent lesson without duplicating its code.

Usage: python3 run_lab.py persistence
       python3 run_lab.py permissions --print

The lesson is trusted local code. Docker labs create and remove their documented
demo volumes. The backup lab keeps its archive in a temporary directory outside the repository
and prints the path.
"""

import argparse
from pathlib import Path
import re
import shutil
import subprocess


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lab", choices=["persistence", "permissions", "backup", "inspect"])
    parser.add_argument("--print", action="store_true", dest="print_only")
    args = parser.parse_args()
    lesson_dir = Path(__file__).resolve().parent
    lesson = (lesson_dir / "index.mdx").read_text(encoding="utf-8")
    pattern = rf'^```sh title="{re.escape(args.lab)}"\n(.*?)\n```$'
    matches = re.findall(pattern, lesson, flags=re.MULTILINE | re.DOTALL)
    if len(matches) != 1:
        parser.error(f"Expected exactly one terminal block for {args.lab}")
    command = matches[0]
    if args.print_only:
        print(command)
        return 0
    if shutil.which("docker") is None:
        parser.error("Docker CLI is unavailable; run this lab on a Docker-enabled machine.")
    return subprocess.run(["sh", "-eu", "-c", command], cwd=lesson_dir, check=False).returncode


if __name__ == "__main__":
    raise SystemExit(main())
