import sqlite3


def main() -> None:
    db = sqlite3.connect(":memory:")
    db.executescript("""
        CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
        CREATE TABLE posts (id INTEGER PRIMARY KEY, author_id INTEGER NOT NULL);
        INSERT INTO authors VALUES (7, 'Mina'), (9, 'Omar');
        INSERT INTO posts VALUES (1, 7), (2, 9), (3, 7);
    """)
    queries: list[str] = []
    db.set_trace_callback(queries.append)

    posts = db.execute("SELECT id, author_id FROM posts ORDER BY id").fetchall()
    naive = [
        db.execute("SELECT name FROM authors WHERE id = ?", (author_id,)).fetchone()[0]
        for _, author_id in posts
    ]
    print("naive:", naive, "SELECTs:", len(queries))

    queries.clear()
    posts = db.execute("SELECT id, author_id FROM posts ORDER BY id").fetchall()
    keys = [author_id for _, author_id in posts]
    unique = list(dict.fromkeys(keys))
    names: dict[int, str] = {}
    if unique:
        placeholders = ",".join("?" for _ in unique)
        rows = db.execute(
            f"SELECT id, name FROM authors WHERE id IN ({placeholders})", unique
        ).fetchall()
        names = dict(rows)
    batched = [names.get(key) for key in keys]
    print("batched:", batched, "SELECTs:", len(queries))
    assert naive == batched
    db.close()


if __name__ == "__main__":
    main()
