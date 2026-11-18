import os
import stat
from pathlib import Path
from tempfile import TemporaryDirectory

if os.geteuid() == 0:
    raise SystemExit("Run as an ordinary user; root can bypass these checks.")

with TemporaryDirectory(prefix="permission-lab-", dir=".") as name:
    root = Path(name)
    folder = root / "reports"
    folder.mkdir()
    report = folder / "report.txt"
    report.write_text("draft\n", encoding="utf-8")
    report.chmod(0o600)
    folder.chmod(0o600)
    try:
        print("directory:", stat.filemode(folder.stat().st_mode))
        print("names:", sorted(os.listdir(folder)))
        try:
            report.read_text(encoding="utf-8")
        except PermissionError:
            print("read: denied")
        else:
            raise RuntimeError("Expected denial; check privileges and ACLs.")
        folder.chmod(stat.S_IMODE(folder.stat().st_mode) | stat.S_IXUSR)
        print("after repair:", report.read_text(encoding="utf-8").strip())
        report.chmod(0o004)
        try:
            report.read_text(encoding="utf-8")
        except PermissionError:
            print("owner read at 0004: denied")
        else:
            raise RuntimeError("Expected owner-class denial.")
        report.chmod(0o400)
        print("file:", stat.filemode(report.stat().st_mode))
        report.unlink()
        print("deleted:", not report.exists())
    finally:
        folder.chmod(0o700)
