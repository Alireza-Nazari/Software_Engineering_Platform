import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE stock (id INTEGER PRIMARY KEY, qty INTEGER NOT NULL);
INSERT INTO stock VALUES (7, 10);
CREATE TABLE progress (id INTEGER PRIMARY KEY, pos INTEGER NOT NULL);
INSERT INTO progress VALUES (1, 0);
""")

def replay(position: int, after: int, fail: bool = False) -> None:
    with db:
        row = db.execute("SELECT pos FROM progress WHERE id = 1").fetchone()
        assert row is not None
        if position <= row[0]:
            return
        if position != row[0] + 1:
            raise ValueError("gap in toy stream")
        db.execute("UPDATE stock SET qty = ? WHERE id = 7", (after,))
        if fail:
            raise RuntimeError("injected failure before progress")
        db.execute("UPDATE progress SET pos = ? WHERE id = 1", (position,))

def show() -> None:
    print(db.execute(
        "SELECT qty, pos FROM stock CROSS JOIN progress"
    ).fetchone())

try:
    replay(1, 8, fail=True)
except RuntimeError:
    show()
replay(1, 8)
replay(1, 8)
show()
db.close()
