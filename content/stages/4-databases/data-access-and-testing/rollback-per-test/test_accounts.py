from collections.abc import Iterator
import sqlite3

import pytest

@pytest.fixture(scope="module")
def baseline() -> Iterator[sqlite3.Connection]:
    connection = sqlite3.connect(":memory:", autocommit=True)
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("CREATE TABLE owner (id INTEGER PRIMARY KEY, name TEXT NOT NULL)")
        connection.execute(
            "CREATE TABLE account (id INTEGER PRIMARY KEY, "
            "owner_id INTEGER NOT NULL REFERENCES owner(id), "
            "balance INTEGER NOT NULL CHECK (balance >= 0))"
        )
        connection.execute("INSERT INTO owner VALUES (1, 'Mina')")
        connection.execute("INSERT INTO account VALUES (1, 1, 100)")
        yield connection
    finally:
        connection.close()

@pytest.fixture
def db(baseline: sqlite3.Connection) -> Iterator[sqlite3.Connection]:
    baseline.execute("BEGIN")
    try:
        yield baseline
    finally:
        still_active = baseline.in_transaction
        if still_active:
            baseline.execute("ROLLBACK")
        if not still_active:
            pytest.fail("test ended the fixture transaction", pytrace=False)

def debit(connection: sqlite3.Connection, amount: int) -> None:
    connection.execute(
        "UPDATE account SET balance = balance - ? WHERE id = ?", (amount, 1)
    )

@pytest.mark.parametrize("amount", [10, 25])
def test_debit(db: sqlite3.Connection, amount: int) -> None:
    assert db.execute("SELECT balance FROM account WHERE id = 1").fetchone() == (100,)
    debit(db, amount)
    assert db.execute("SELECT balance FROM account WHERE id = 1").fetchone() == (100 - amount,)

def test_insert(db: sqlite3.Connection) -> None:
    assert db.execute("SELECT COUNT(*) FROM account").fetchone() == (1,)
    db.execute("INSERT INTO account VALUES (2, 1, 50)")
    assert db.execute("SELECT COUNT(*) FROM account").fetchone() == (2,)

@pytest.mark.xfail(raises=AssertionError, strict=True, reason="demonstrate failure cleanup")
def test_failed_assertion(db: sqlite3.Connection) -> None:
    debit(db, 25)
    assert False, "deliberate failure after writing"

def test_baseline(db: sqlite3.Connection) -> None:
    assert db.execute("SELECT * FROM account ORDER BY id").fetchall() == [(1, 1, 100)]

def test_reject_missing_owner(db: sqlite3.Connection) -> None:
    with pytest.raises(sqlite3.IntegrityError):
        db.execute("INSERT INTO account VALUES (2, 999, 50)")
    assert db.execute("SELECT * FROM account ORDER BY id").fetchall() == [(1, 1, 100)]
