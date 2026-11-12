import sqlite3

def visible_ids(db: sqlite3.Connection, actor: int | None) -> list[int]:
    if actor is None:
        return []
    rows = db.execute("""
        SELECT d.id FROM documents AS d
        WHERE d.owner_id = ? OR EXISTS (
            SELECT 1 FROM grants AS g
            WHERE g.document_id = d.id AND g.principal_id = ?
              AND g.action = 'read'
        ) ORDER BY d.id
    """, (actor, actor))
    return [int(row[0]) for row in rows]

def rename(
    db: sqlite3.Connection, actor: int | None, document: int, title: str,
) -> bool:
    if actor is None:
        return False
    with db:
        result = db.execute("""
            UPDATE documents SET title = ?
            WHERE id = ? AND (owner_id = ? OR EXISTS (
                SELECT 1 FROM grants AS g
                WHERE g.document_id = documents.id AND g.principal_id = ?
                  AND g.action = 'update'
            ))
        """, (title, document, actor, actor))
    return result.rowcount == 1

def revoke_update(
    db: sqlite3.Connection, actor: int | None, document: int, recipient: int,
) -> bool:
    if actor is None:
        return False
    with db:
        result = db.execute("""
            DELETE FROM grants
            WHERE document_id = ? AND principal_id = ? AND action = 'update'
              AND EXISTS (
                  SELECT 1 FROM documents AS d
                  WHERE d.id = grants.document_id AND d.owner_id = ?
              )
        """, (document, recipient, actor))
    return result.rowcount == 1

db = sqlite3.connect(":memory:")
db.executescript("""
    PRAGMA foreign_keys = ON;
    CREATE TABLE documents (
        id INTEGER PRIMARY KEY, owner_id INTEGER NOT NULL, title TEXT NOT NULL
    );
    CREATE TABLE grants (
        document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        principal_id INTEGER NOT NULL,
        action TEXT NOT NULL CHECK (action IN ('read', 'update')),
        PRIMARY KEY (document_id, principal_id, action)
    );
    INSERT INTO documents VALUES (41, 7, 'Budget'), (42, 9, 'Forecast');
    INSERT INTO grants VALUES (41, 8, 'read'), (41, 8, 'update');
""")
try:
    print("Jonah sees:", visible_ids(db, 8))
    print("Jonah renames:", rename(db, 8, 41, "Reviewed"))
    print("outsider renames:", rename(db, 9, 41, "Intrusion"))
    print("owner revokes:", revoke_update(db, 7, 41, 8))
    print("Jonah after revoke:", rename(db, 8, 41, "Too late"))
    print("missing document:", rename(db, 7, 999, "Missing"))
    print("stored title:", db.execute(
        "SELECT title FROM documents WHERE id = 41"
    ).fetchone()[0])
finally:
    db.close()
