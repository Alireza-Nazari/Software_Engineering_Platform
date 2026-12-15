"""Demonstrate WAL recovery after one child exits without closing SQLite.

Usage: python3 -I -B sqlite_crash.py EXISTING_SCRATCH_DIRECTORY
The directory must not already contain orders.db or its SQLite sidecar files.
"""

import os
from pathlib import Path
import sqlite3
import subprocess
import sys


def open_database(path: Path) -> sqlite3.Connection:
    db = sqlite3.connect(path, isolation_level=None)
    if db.execute("PRAGMA journal_mode=WAL").fetchone() != ("wal",):
        db.close()
        raise RuntimeError("This experiment requires WAL mode.")
    db.execute("PRAGMA synchronous=FULL")
    db.execute("PRAGMA fullfsync=ON")
    db.execute("PRAGMA wal_autocheckpoint=0")
    return db


def writer(path: Path) -> None:
    db = open_database(path)
    db.execute("BEGIN")
    db.execute("INSERT INTO orders VALUES (42, 'paid')")
    db.execute("COMMIT")
    db.execute("BEGIN")
    db.execute("INSERT INTO orders VALUES (43, 'pending')")
    # Exit this child immediately: no close, rollback, or Python cleanup.
    os._exit(0)


def describe_wal(path: Path) -> None:
    # Inspect metadata before SQLite reopens; this is not a recovery validator.
    with path.open("rb") as wal:
        header = wal.read(32)
        frame = wal.read(24)
    if len(header) != 32 or len(frame) != 24:
        raise RuntimeError("Expected a WAL header and at least one frame.")
    print("WAL format:", int.from_bytes(header[4:8], "big"))
    print("first frame: page={}, commit_pages={}".format(
        int.from_bytes(frame[:4], "big"), int.from_bytes(frame[4:8], "big"),
    ))


def demonstrate(directory: Path) -> None:
    path = directory / "orders.db"
    if not directory.is_dir():
        raise SystemExit("Pass an existing scratch directory.")
    if any(Path(str(path) + suffix).exists()
           for suffix in ("", "-wal", "-shm", "-journal")):
        raise SystemExit("Use a scratch directory without orders.db files.")

    db = open_database(path)
    db.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, status TEXT NOT NULL)")
    db.close()

    subprocess.run(
        [sys.executable, "-I", "-B", str(Path(__file__).resolve()),
         "--writer", str(path)],
        check=True,
    )
    wal_path = Path(str(path) + "-wal")
    print("WAL left by child:", wal_path.is_file())
    describe_wal(wal_path)
    db = open_database(path)
    try:
        print("mode:", db.execute("PRAGMA journal_mode").fetchone()[0])
        print("synchronous:", db.execute("PRAGMA synchronous").fetchone()[0])
        print("rows:", db.execute("SELECT id, status FROM orders ORDER BY id").fetchall())
        print("passive checkpoint:", db.execute("PRAGMA wal_checkpoint(PASSIVE)").fetchone())
        print("WAL retained after passive:", wal_path.stat().st_size > 0)
        print("truncate checkpoint:", db.execute("PRAGMA wal_checkpoint(TRUNCATE)").fetchone())
        print("WAL bytes after truncate:", wal_path.stat().st_size)
        print("quick_check:", db.execute("PRAGMA quick_check").fetchone()[0])
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--writer":
        writer(Path(sys.argv[2]))
    elif len(sys.argv) == 2:
        demonstrate(Path(sys.argv[1]).resolve())
    else:
        raise SystemExit("Usage: python3 -I -B sqlite_crash.py SCRATCH_DIRECTORY")
