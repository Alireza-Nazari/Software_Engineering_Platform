import sqlite3

db = sqlite3.connect(":memory:", autocommit=False)
db.execute("CREATE TABLE job (id INTEGER PRIMARY KEY, cursor INTEGER, state TEXT)")
db.execute("CREATE TABLE output (position INTEGER PRIMARY KEY, value INTEGER)")
db.execute("INSERT INTO job VALUES (1, 0, 'running')")
db.commit()
source = (1, 2, 3, 4)

def checkpoint() -> int:
    row = db.execute("SELECT cursor FROM job WHERE id = 1").fetchone()
    assert row is not None
    return int(row[0])

def write_chunk(start: int, stop: int, fail: bool = False) -> bool:
    if not 0 <= start < stop <= len(source):
        raise ValueError("invalid chunk")
    with db:
        if checkpoint() != start:
            return False  # Replayed chunks cannot advance the checkpoint twice.
        for position in range(start, stop):
            db.execute("INSERT INTO output VALUES (?, ?)",
                       (position, source[position] ** 2))
        db.execute("UPDATE job SET cursor = ? WHERE id = 1", (stop,))
        if fail:
            raise RuntimeError("simulated interruption before commit")
    return True

try:
    write_chunk(0, 2, fail=True)
except RuntimeError:
    count = db.execute("SELECT COUNT(*) FROM output").fetchone()[0]
    print("after rollback:", checkpoint(), count)

write_chunk(0, 2)
print("saved cursor:", checkpoint())
print("replayed chunk accepted:", write_chunk(0, 2))
write_chunk(checkpoint(), 4)

with db:
    db.execute("CREATE TABLE result (job_id INTEGER PRIMARY KEY, body TEXT)")
    body = ",".join(str(row[0]) for row in
                    db.execute("SELECT value FROM output ORDER BY position"))
    db.execute("INSERT INTO result VALUES (?, ?)", (1, body))
    db.execute("UPDATE job SET state = 'succeeded' WHERE id = 1")

print("result:", db.execute("SELECT body FROM result").fetchone()[0])
print("state:", db.execute("SELECT state FROM job").fetchone()[0])
db.close()
