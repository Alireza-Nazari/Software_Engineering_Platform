"""Demonstrate independent copies and hard links using tiny text files, not a database."""

import argparse
from pathlib import Path
import shutil


def demonstrate(work: Path) -> None:
    work = work.resolve()
    if not work.is_dir() or work.stat().st_mode & 0o077:
        raise ValueError("Use an existing private directory created by mktemp -d.")
    root = work / "file-demo"
    root.mkdir(mode=0o700)  # Refuse to overwrite an earlier run.
    source, copied, linked = (root / name for name in ("source", "copy", "link"))
    source.write_text("orders 1, 2", encoding="utf-8")
    shutil.copyfile(source, copied)
    linked.hardlink_to(source)
    print("Same file through link:", source.samefile(linked))
    print("Same file through copy:", source.samefile(copied))
    # Truncate and write through the existing name; do not replace it by renaming.
    linked.write_text("orders 1, 2, 3", encoding="utf-8")
    print("Source after linked write:", source.read_text(encoding="utf-8"))
    print("Independent copy:", copied.read_text(encoding="utf-8"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work-dir", required=True, type=Path)
    args = parser.parse_args()
    demonstrate(args.work_dir)
