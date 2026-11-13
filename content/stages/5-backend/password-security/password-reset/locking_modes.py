"""Observe file-backed SQLite readers and writers on local Python 3.12+."""

import os
import sqlite3
import tempfile


def report_busy(label: str, error: sqlite3.OperationalError) -> None:
    if error.sqlite_errorcode != sqlite3.SQLITE_BUSY:
        raise error
    print(f"{label}: {error.sqlite_errorname}: {error}")


def probe(mode: str) -> None:
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "locks.db")
        a, b, reader = [
            sqlite3.connect(path, autocommit=True, timeout=0) for _ in range(3)
        ]
        try:
            # The PRAGMA keyword is selected from two fixed demo values, not input.
            pragma = {"delete": "PRAGMA journal_mode = DELETE", "wal": "PRAGMA journal_mode = WAL"}
            actual_mode = a.execute(pragma[mode]).fetchone()[0]
            assert actual_mode == mode
            print("journal_mode:", actual_mode)
            a.execute("CREATE TABLE accounts (id INTEGER PRIMARY KEY, password_hash TEXT)")
            a.execute("INSERT INTO accounts VALUES (7, 'old')")
            a.execute("BEGIN IMMEDIATE")
            a.execute("UPDATE accounts SET password_hash = ? WHERE id = ?", ("new", 7))
            try:
                b.execute("BEGIN IMMEDIATE")
            except sqlite3.OperationalError as error:
                report_busy("B write", error)
            else:
                raise AssertionError("A second writer must not acquire the write slot")

            reader.execute("BEGIN")
            query = "SELECT password_hash FROM accounts WHERE id = 7"
            print("reader during A:", reader.execute(query).fetchone()[0])
            try:
                a.execute("COMMIT")
            except sqlite3.OperationalError as error:
                assert mode == "delete" and a.in_transaction
                report_busy("A commit with reader", error)
                try:
                    b.execute(query).fetchone()
                except sqlite3.OperationalError as error:
                    report_busy("new reader during pending commit", error)
                else:
                    raise AssertionError("The pending writer must block new readers")
                reader.execute("ROLLBACK")
                a.execute("COMMIT")
            else:
                assert mode == "wal"
                print("A commit with reader: ok")
                print("existing reader after commit:", reader.execute(query).fetchone()[0])
                reader.execute("ROLLBACK")
            print("reader after commit:", b.execute(query).fetchone()[0])
        finally:
            for db in (a, b, reader):
                db.close()


if __name__ == "__main__":
    print("SQLite:", sqlite3.sqlite_version)
    for journal_mode in ("delete", "wal"):
        probe(journal_mode)
