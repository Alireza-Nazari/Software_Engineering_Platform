import sqlite3

MAX_PAGE = 100

def make_db() -> sqlite3.Connection:
    db = sqlite3.connect(":memory:")
    db.execute("""
        CREATE TABLE documents (
            id INTEGER PRIMARY KEY,
            owner TEXT NOT NULL,
            title TEXT NOT NULL CHECK(length(title) <= 200)
        )
    """)
    db.execute("CREATE INDEX documents_owner_id ON documents(owner, id)")
    db.executemany("INSERT INTO documents VALUES (?, ?, ?)", [
        (1, "alice", "A"), (2, "bob", "B"),
        (3, "alice", "C"), (4, "alice", "D")
    ])
    db.commit()
    return db

def export_page(
    db: sqlite3.Connection, user: str, after: int, limit: int
) -> list[tuple[int, str]]:
    if type(after) is not int or after < 0 or after > 2**63 - 1:
        raise ValueError("invalid cursor")
    if type(limit) is not int or not 1 <= limit <= MAX_PAGE:
        raise ValueError("limit must be 1..100")
    rows = db.execute(
        "SELECT id, title FROM documents "
        "WHERE owner = ? AND id > ? ORDER BY id LIMIT ?",
        (user, after, limit),
    )
    return [(int(row[0]), str(row[1])) for row in rows]

def main() -> None:
    db = make_db()
    statements: list[str] = []
    db.set_trace_callback(statements.append)
    try:
        first = export_page(db, "alice", 0, 2)
        second = export_page(db, "alice", first[-1][0], 2)
        print("first:", first)
        print("second:", second)
        print("queries:", len(statements))
        statements.clear()
        try:
            export_page(db, "alice", 0, 101)
        except ValueError as error:
            print("rejected:", error)
        print("queries after rejection:", len(statements))
    finally:
        db.close()

if __name__ == "__main__":
    main()
