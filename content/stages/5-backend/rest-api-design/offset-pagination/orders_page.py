import json
import sqlite3

def page_orders(
    db: sqlite3.Connection, tenant: str, limit: int, offset: int
) -> dict[str, object]:
    if not 1 <= limit <= 100 or offset < 0:
        raise ValueError("invalid window")
    rows = db.execute(
        "SELECT id FROM orders WHERE tenant = ? AND status = ? "
        "ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?",
        (tenant, "open", limit + 1, offset),
    ).fetchall()
    return {
        "data": [{"id": int(row[0])} for row in rows[:limit]],
        "meta": {"limit": limit, "offset": offset, "has_more": len(rows) > limit},
    }

db = sqlite3.connect(":memory:")
try:
    db.executescript("""
        CREATE TABLE orders (
            id INTEGER PRIMARY KEY, tenant TEXT NOT NULL,
            status TEXT NOT NULL, created_at INTEGER NOT NULL
        );
        CREATE INDEX orders_page
            ON orders(tenant, status, created_at DESC, id DESC);
    """)
    db.executemany("INSERT INTO orders VALUES (?, ?, ?, ?)", [
        (101, "a", "open", 10), (102, "a", "open", 10),
        (103, "b", "open", 12), (104, "a", "closed", 11),
        (105, "a", "open", 11), (106, "a", "open", 12),
        (107, "a", "open", 12),
    ])
    db.commit()
    for start in (0, 2, 4):
        print(json.dumps(page_orders(db, "a", 2, start), sort_keys=True))
finally:
    db.close()
