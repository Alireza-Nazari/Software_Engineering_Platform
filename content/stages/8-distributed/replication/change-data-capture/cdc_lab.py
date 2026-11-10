import sqlite3
from dataclasses import dataclass


@dataclass(frozen=True)
class Event:
    position: int
    key: int
    price: int | None

def apply(db: sqlite3.Connection, event: Event, fail: bool = False) -> bool:
    with db:
        row = db.execute("SELECT position FROM progress WHERE id = 1").fetchone()
        assert row is not None
        if event.position <= int(row[0]):
            return False
        if event.price is None:
            db.execute("DELETE FROM products WHERE id = ?", (event.key,))
        else:
            db.execute(
                "INSERT INTO products(id, price) VALUES (?, ?) "
                "ON CONFLICT(id) DO UPDATE SET price = excluded.price",
                (event.key, event.price),
            )
        if fail:
            raise RuntimeError("injected failure before commit")
        db.execute("UPDATE progress SET position = ? WHERE id = 1", (event.position,))
    return True

def show(db: sqlite3.Connection, label: str) -> None:
    products = db.execute("SELECT id, price FROM products ORDER BY id").fetchall()
    row = db.execute("SELECT position FROM progress WHERE id = 1").fetchone()
    assert row is not None
    print(f"{label}: rows={products}, checkpoint={row[0]}")

def main() -> None:
    db = sqlite3.connect(":memory:")
    db.executescript(
        "CREATE TABLE products(id INTEGER PRIMARY KEY, price INTEGER NOT NULL);"
        "CREATE TABLE progress(id INTEGER PRIMARY KEY CHECK(id = 1), position INTEGER);"
        "INSERT INTO progress VALUES (1, 0);"
    )
    events = [Event(1, 7, 1200), Event(2, 7, 1350), Event(3, 7, None)]
    apply(db, events[0])
    try:
        apply(db, events[1], fail=True)
    except RuntimeError:
        print("injected failure")
    show(db, "after rollback")
    print("retry applied:", apply(db, events[1]))
    show(db, "after retry")
    print("duplicate applied:", apply(db, events[1]))
    apply(db, events[2])
    show(db, "after delete")
    db.close()

if __name__ == "__main__":
    main()
