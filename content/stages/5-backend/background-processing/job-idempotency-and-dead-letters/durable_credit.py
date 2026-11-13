import sqlite3

def create_schema(db: sqlite3.Connection) -> None:
    db.executescript("""
        CREATE TABLE accounts (
            tenant TEXT PRIMARY KEY,
            balance INTEGER NOT NULL
        );
        CREATE TABLE credits (
            tenant TEXT NOT NULL,
            operation TEXT NOT NULL,
            amount INTEGER NOT NULL CHECK (amount > 0),
            PRIMARY KEY (tenant, operation)
        );
    """)

def credit(db: sqlite3.Connection, tenant: str, operation: str,
           amount: int, fail_before_commit: bool = False) -> str:
    if amount <= 0:
        raise ValueError("amount must be positive")
    db.execute("BEGIN IMMEDIATE")
    try:
        prior = db.execute(
            "SELECT amount FROM credits WHERE tenant = ? AND operation = ?",
            (tenant, operation),
        ).fetchone()
        if prior is not None:
            if prior[0] != amount:
                raise ValueError("key reused with different amount")
            db.execute("COMMIT")
            return "duplicate"
        db.execute(
            "INSERT INTO accounts VALUES (?, ?) "
            "ON CONFLICT(tenant) DO UPDATE SET balance = balance + excluded.balance",
            (tenant, amount),
        )
        db.execute("INSERT INTO credits VALUES (?, ?, ?)",
                   (tenant, operation, amount))
        if fail_before_commit:
            raise RuntimeError("interrupted before commit")
        db.execute("COMMIT")
        return "applied"
    except BaseException:
        if db.in_transaction:
            db.execute("ROLLBACK")
        raise

def demo() -> None:
    db = sqlite3.connect(":memory:", autocommit=True)
    create_schema(db)
    try:
        credit(db, "shop-a", "R17", 25, fail_before_commit=True)
    except RuntimeError:
        print("rolled back:", db.execute("SELECT COUNT(*) FROM credits").fetchone()[0])
    print("retry:", credit(db, "shop-a", "R17", 25))
    # A lost acknowledgment causes the same call after a successful commit.
    print("redelivery:", credit(db, "shop-a", "R17", 25))
    print("balance:", db.execute("SELECT balance FROM accounts").fetchone()[0])
    db.close()

if __name__ == "__main__":
    demo()
