"""Create a private report without replacing an existing name."""

import os
import stat
from pathlib import Path
from tempfile import TemporaryDirectory


def create_report(path: Path, text: str) -> None:
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL
    descriptor = os.open(path, flags, 0o600)
    with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
        stream.write(text)


with TemporaryDirectory(prefix="permission-lab-", dir=".") as name:
    report = Path(name) / "report.txt"
    previous = os.umask(0o022)
    try:
        create_report(report, "draft\n")
        print("mode:", format(stat.S_IMODE(report.stat().st_mode), "04o"))
        try:
            create_report(report, "replacement\n")
        except FileExistsError:
            print("second create: refused")
        print("content:", report.read_text(encoding="utf-8").strip())
    finally:
        os.umask(previous)
