import sqlite3

def read_document(
    db: sqlite3.Connection, verified_user: str | None, document_id: str
) -> str | None:
    if verified_user is None:
        return None
    row = db.execute(
        "SELECT d.body FROM documents AS d "
        "JOIN memberships AS m ON m.tenant = d.tenant "
        "WHERE d.id = ? AND m.user = ?",
        (document_id, verified_user),
    ).fetchone()
    return None if row is None else str(row[0])

def main() -> None:
    db = sqlite3.connect(":memory:")
    try:
        db.executescript(
            "CREATE TABLE documents(id TEXT PRIMARY KEY, tenant TEXT NOT NULL, body TEXT NOT NULL);"
            "CREATE TABLE memberships(user TEXT NOT NULL, tenant TEXT NOT NULL, PRIMARY KEY(user, tenant));"
            "INSERT INTO documents VALUES ('d1', 'red', 'Red report'),"
            "('d2', 'blue', 'Blue report');"
            "INSERT INTO memberships VALUES ('mira', 'red'), ('leo', 'blue');"
        )
        for user, document_id in (
            ("mira", "d1"), ("mira", "d2"), (None, "d1"), ("mira", "missing")
        ):
            body = read_document(db, user, document_id)
            print("DENIED" if body is None else body)
    finally:
        db.close()

if __name__ == "__main__":
    main()
