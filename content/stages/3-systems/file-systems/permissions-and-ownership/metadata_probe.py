import os
import stat
from pathlib import Path
from tempfile import TemporaryDirectory

if os.geteuid() == 0:
    raise SystemExit("Run as an ordinary user.")

with TemporaryDirectory(prefix="permission-lab-", dir=".") as name:
    report = Path(name) / "report.txt"
    alias = Path(name) / "alias.txt"
    report.write_text("draft\n", encoding="utf-8")
    report.chmod(0o600)
    alias.hardlink_to(report)
    print("same inode:", report.stat().st_ino == alias.stat().st_ino)
    with report.open(encoding="utf-8") as stream:
        alias.chmod(0o000)
        print("original mode:", format(stat.S_IMODE(report.stat().st_mode), "04o"))
        try:
            report.read_text(encoding="utf-8")
        except PermissionError:
            print("new open: denied")
        else:
            raise RuntimeError("Expected denial; check privileges and ACLs.")
        print("existing handle:", stream.read().strip())
