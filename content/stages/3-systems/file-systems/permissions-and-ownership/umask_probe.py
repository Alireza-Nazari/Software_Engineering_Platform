"""Run with native Python 3.13 in a writable directory without inherited ACLs."""

import os
import stat
from pathlib import Path
from tempfile import TemporaryDirectory

with TemporaryDirectory(prefix="permission-lab-", dir=".") as name:
    root = Path(name)
    previous = os.umask(0o027)
    try:
        report = root / "report.txt"
        report.write_text("draft\n", encoding="utf-8")
        folder = root / "reports"
        folder.mkdir(mode=0o777)
        print("file:", format(stat.S_IMODE(report.stat().st_mode), "04o"))
        print("directory:", format(stat.S_IMODE(folder.stat().st_mode), "04o"))
        os.umask(0o077)
        print("existing:", format(stat.S_IMODE(report.stat().st_mode), "04o"))
        report.chmod(0o660)
        print("after chmod:", format(stat.S_IMODE(report.stat().st_mode), "04o"))
    finally:
        os.umask(previous)
