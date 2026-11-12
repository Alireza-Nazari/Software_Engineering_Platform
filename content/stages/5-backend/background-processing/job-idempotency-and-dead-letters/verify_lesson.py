"""Verify lesson cells and database failure boundaries with Python 3.13+.

Run from any directory with python3 -B /path/to/this/file.py.
Temporary database files stay inside this lesson directory and are removed.
"""

import re
import sqlite3
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier

sys.dont_write_bytecode = True

from durable_credit import create_schema, credit

HERE = Path(__file__).resolve().parent


def verify_cells() -> None:
    text = (HERE / "index.mdx").read_text()
    cells = re.findall(
        r'```python run title="([^"]+)"\n(.*?)\n```\s*```output\n(.*?)\n```',
        text,
        re.S,
    )
    assert len(cells) == 4
    for title, source, expected in cells:
        result = subprocess.run(
            [sys.executable, "-I", "-B", "-c", source],
            text=True,
            capture_output=True,
            timeout=10,
            check=True,
        )
        assert not result.stderr, (title, result.stderr)
        assert result.stdout.rstrip() == expected.rstrip(), title
        if title == "durable_credit.py":
            assert (HERE / title).read_text().rstrip() == source.rstrip()
    print(f"lesson cells: {len(cells)} outputs matched")


def verify_faults_and_identity() -> None:
    db = sqlite3.connect(":memory:", autocommit=True)
    create_schema(db)
    try:
        try:
            credit(db, "a", "R17", 25, fail_before_commit=True)
        except RuntimeError:
            pass
        else:
            raise AssertionError("fault did not propagate")
        assert not db.in_transaction
        assert db.execute("SELECT COUNT(*) FROM accounts").fetchone()[0] == 0
        assert db.execute("SELECT COUNT(*) FROM credits").fetchone()[0] == 0
        assert credit(db, "a", "R17", 25) == "applied"
        assert credit(db, "a", "R17", 25) == "duplicate"
        try:
            credit(db, "a", "R17", 30)
        except ValueError:
            pass
        else:
            raise AssertionError("conflicting payload was accepted")
        assert not db.in_transaction
        assert credit(db, "a", "R18", 25) == "applied"
        assert credit(db, "b", "R17", 25) == "applied"
        for amount in (0, -1):
            try:
                credit(db, "a", "invalid", amount)
            except ValueError:
                pass
            else:
                raise AssertionError("invalid amount was accepted")
        assert db.execute(
            "SELECT tenant, balance FROM accounts ORDER BY tenant"
        ).fetchall() == [("a", 50), ("b", 25)]
        assert db.execute("SELECT COUNT(*) FROM credits").fetchone()[0] == 3
    finally:
        db.close()
    print("database faults, payload conflicts, and tenant scopes: passed")


def verify_reopen_and_competing_connections() -> None:
    with TemporaryDirectory(prefix=".credit-check-", dir=HERE) as temporary:
        path = Path(temporary) / "credits.sqlite3"
        db = sqlite3.connect(path, autocommit=True)
        create_schema(db)
        assert credit(db, "a", "R17", 25) == "applied"
        db.close()

        db = sqlite3.connect(path, autocommit=True)
        contender = sqlite3.connect(path, autocommit=True, timeout=0)
        try:
            assert credit(db, "a", "R17", 25) == "duplicate"
            db.execute("BEGIN IMMEDIATE")
            try:
                credit(contender, "a", "R18", 25)
            except sqlite3.OperationalError as error:
                assert "locked" in str(error)
            else:
                raise AssertionError("competing write bypassed active transaction")
            finally:
                db.execute("ROLLBACK")
            assert credit(contender, "a", "R18", 25) == "applied"
        finally:
            contender.close()
            db.close()

        barrier = Barrier(2)

        def worker() -> str:
            connection = sqlite3.connect(path, autocommit=True, timeout=5)
            try:
                barrier.wait(timeout=5)
                return credit(connection, "a", "R19", 25)
            finally:
                connection.close()

        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(worker) for _ in range(2)]
            assert sorted(future.result(timeout=10) for future in futures) == [
                "applied", "duplicate"
            ]

        db = sqlite3.connect(path, autocommit=True)
        try:
            assert db.execute("SELECT balance FROM accounts").fetchone()[0] == 75
            assert db.execute("SELECT COUNT(*) FROM credits").fetchone()[0] == 3
        finally:
            db.close()
    print("database reopen, write contention, and concurrent duplicate: passed")


if __name__ == "__main__":
    verify_cells()
    verify_faults_and_identity()
    verify_reopen_and_competing_connections()
