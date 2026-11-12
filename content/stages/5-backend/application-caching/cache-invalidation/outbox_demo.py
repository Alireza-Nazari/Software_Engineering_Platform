import sqlite3

db = sqlite3.connect(":memory:", autocommit=False)
db.execute("CREATE TABLE product (id INTEGER PRIMARY KEY, price INTEGER)")
db.execute("CREATE TABLE outbox (id INTEGER PRIMARY KEY, cache_key TEXT)")
db.execute("INSERT INTO product VALUES (7, 20)")
db.commit()
cache: dict[str, int] = {"product:7": 20}

def update_price(price: int, fail_before_commit: bool = False) -> None:
    with db:
        db.execute("UPDATE product SET price = ? WHERE id = 7", (price,))
        db.execute("INSERT INTO outbox(cache_key) VALUES (?)", ("product:7",))
        if fail_before_commit:
            raise ValueError("cancel transaction")

def deliver(cache_available: bool) -> None:
    rows = db.execute("SELECT id, cache_key FROM outbox ORDER BY id").fetchall()
    for event_id, key in rows:
        if not cache_available:
            raise ConnectionError("simulated cache outage")
        cache.pop(str(key), None)
        with db:
            db.execute("DELETE FROM outbox WHERE id = ?", (event_id,))

def show(label: str) -> None:
    row = db.execute("SELECT price FROM product WHERE id = 7").fetchone()
    count = db.execute("SELECT COUNT(*) FROM outbox").fetchone()
    assert row is not None and count is not None
    print(f"{label}: source={row[0]}, cached={cache.get('product:7')}, pending={count[0]}")

try:
    update_price(99, fail_before_commit=True)
except ValueError:
    show("rolled back")

update_price(25)
try:
    deliver(cache_available=False)
except ConnectionError:
    show("delivery failed")

deliver(cache_available=True)
show("retried")
deliver(cache_available=True)
show("repeated")
db.close()
