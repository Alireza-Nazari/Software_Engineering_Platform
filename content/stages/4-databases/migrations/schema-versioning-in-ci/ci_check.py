"""A disposable SQLite migration-check lab, not a production migration runner.

Run with Python 3.13: python3 -B ci_check.py
Use --broken to demonstrate a populated-upgrade failure, or --plan to inspect
the example query plan. Every database exists only in memory.
"""

import argparse
import sqlite3


Migration = tuple[str, tuple[str, ...]]
MIGRATIONS: tuple[Migration, ...] = (
    (
        "r1",
        ("CREATE TABLE accounts (id INTEGER PRIMARY KEY, email TEXT NOT NULL)",),
    ),
    (
        "r2",
        (
            "ALTER TABLE accounts ADD COLUMN display_name TEXT NOT NULL DEFAULT ''",
            "CREATE INDEX accounts_email_idx ON accounts(email)",
        ),
    ),
)
LEGACY_ROWS = [(1, "shared@example.test"), (2, "shared@example.test")]


def require(condition: bool, message: str) -> None:
    """Keep gate checks active even when Python runs with optimization enabled."""
    if not condition:
        raise AssertionError(message)


def connect() -> sqlite3.Connection:
    db = sqlite3.connect(":memory:", autocommit=True)
    db.execute("CREATE TABLE migration_history (revision TEXT PRIMARY KEY)")
    return db


def history(db: sqlite3.Connection) -> list[str]:
    return [row[0] for row in db.execute(
        "SELECT revision FROM migration_history ORDER BY rowid"
    )]


def upgrade(db: sqlite3.Connection, migrations: tuple[Migration, ...]) -> None:
    """Apply a fixed, linear history using one transaction per revision."""
    expected = [revision for revision, _ in migrations]
    applied = history(db)
    if len(set(expected)) != len(expected):
        raise ValueError("duplicate revision")
    if applied != expected[:len(applied)]:
        raise ValueError("database history is not a prefix of this release")
    for revision, statements in migrations[len(applied):]:
        db.execute("BEGIN")
        try:
            for statement in statements:
                db.execute(statement)
            db.execute("INSERT INTO migration_history VALUES (?)", (revision,))
            db.execute("COMMIT")
        except Exception as error:
            if db.in_transaction:
                db.execute("ROLLBACK")
            error.add_note(f"failed revision: {revision}")
            raise


def check_path(populated: bool, broken: bool, show_plan: bool) -> None:
    db = connect()
    try:
        if populated:
            upgrade(db, MIGRATIONS[:1])
            db.executemany("INSERT INTO accounts VALUES (?, ?)", LEGACY_ROWS)

        candidate = MIGRATIONS
        if broken:
            # Deliberately faulty, unreleased r2 for the debugging exercise.
            candidate = (MIGRATIONS[0], (
                "r2",
                (MIGRATIONS[1][1][0],
                 "CREATE UNIQUE INDEX accounts_email_idx ON accounts(email)"),
            ))
        upgrade(db, candidate)
        require(history(db) == ["r1", "r2"], "wrong target history")
        columns = {row[1]: row for row in db.execute("PRAGMA table_info(accounts)")}
        require(list(columns) == ["id", "email", "display_name"], "wrong columns")
        # table_info reports type, NOT NULL, and default in fields 2 through 4.
        require(columns["display_name"][2:5] == ("TEXT", 1, "''"),
                "wrong display_name type, nullability, or default")
        indexes = {row[1]: row for row in db.execute("PRAGMA index_list(accounts)")}
        require("accounts_email_idx" in indexes, "missing email index")
        email_index = indexes["accounts_email_idx"]
        # A partial index covers only selected rows; this index must cover all rows.
        require(email_index[2] == 0 and email_index[4] == 0,
                "wrong index uniqueness or partial-index flag")
        keys = [row[2] for row in db.execute("PRAGMA index_info(accounts_email_idx)")]
        require(keys == ["email"], "wrong indexed columns")
        if populated:
            rows = db.execute("SELECT id, email FROM accounts ORDER BY id").fetchall()
            require(rows == LEGACY_ROWS, "legacy rows changed")
            names = db.execute("SELECT display_name FROM accounts ORDER BY id").fetchall()
            require(names == [("",), ("",)], "unexpected default")

        # Old application writes omit the new column; new writes supply it.
        db.execute("INSERT INTO accounts (id, email) VALUES (10, 'old@example.test')")
        db.execute("INSERT INTO accounts (id, email, display_name) "
                   "VALUES (11, 'new@example.test', 'Nora')")
        old_read = db.execute(
            "SELECT id, email FROM accounts WHERE id = 10"
        ).fetchone()
        require(old_read == (10, "old@example.test"), "old application read failed")
        names = db.execute(
            "SELECT display_name FROM accounts WHERE id >= 10 ORDER BY id"
        ).fetchall()
        require(names == [("",), ("Nora",)], "application contract failed")
        before = db.execute("SELECT * FROM accounts ORDER BY id").fetchall()
        upgrade(db, candidate)
        require(history(db) == ["r1", "r2"], "history changed on second invocation")
        require(db.execute("SELECT * FROM accounts ORDER BY id").fetchall() == before,
                "rows changed on second invocation")
        print(f"{'upgrade' if populated else 'fresh'}: PASS")
        if show_plan and not populated:
            for row in db.execute(
                "EXPLAIN QUERY PLAN SELECT id FROM accounts WHERE email = ?",
                ("old@example.test",),
            ):
                print(row[3])
    finally:
        db.close()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--broken", action="store_true")
    parser.add_argument("--plan", action="store_true")
    args = parser.parse_args()
    failed = False
    for populated in (False, True):
        try:
            check_path(populated, args.broken, args.plan)
        except (sqlite3.Error, AssertionError, ValueError) as error:
            label = "upgrade" if populated else "fresh"
            print(f"{label}: FAIL ({type(error).__name__})")
            for note in getattr(error, "__notes__", ()):
                print(note)
            print(f"reason: {error}")
            failed = True
    if failed:
        print("migration gate: FAIL")
        return 1
    print("migration gate: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
