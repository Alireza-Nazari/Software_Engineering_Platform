import sqlite3


def edit_document(
    db: sqlite3.Connection, actor: str, document_id: int, body: str
) -> None:
    with db:
        changed = db.execute(
            "UPDATE documents SET body = ? WHERE id = ? AND owner = ?",
            (body, document_id, actor),
        ).rowcount
        if changed != 1:
            raise PermissionError("not available")


db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE documents (id INTEGER PRIMARY KEY, owner TEXT, body TEXT)")
db.execute("INSERT INTO documents VALUES (7, 'alice', 'draft')")
db.commit()

for actor in ("bob", "alice"):
    try:
        edit_document(db, actor, 7, "revised")
        print(actor, "allowed")
    except PermissionError:
        print(actor, "denied")

# A transfer revokes Alice's permission before her next write.
with db:
    db.execute("UPDATE documents SET owner = 'carol' WHERE id = 7")
try:
    edit_document(db, "alice", 7, "stale edit")
except PermissionError:
    print("former owner denied")
print(db.execute("SELECT owner, body FROM documents WHERE id = 7").fetchone())
db.close()
