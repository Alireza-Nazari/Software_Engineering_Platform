"""StudySeats fixture v1: inspect behavior without a server or external service."""

import argparse
import sqlite3


def notify(name: str, fail: bool) -> None:
    print(f"notify:attempt {name}")
    if fail:
        raise RuntimeError("notification unavailable")
    print("notify:returned (local stub)")


def reserve(db: sqlite3.Connection, name: str, fail: bool) -> None:
    if not name.strip():
        raise ValueError("name required")
    print("reserve:validated")
    db.execute("INSERT INTO reservations (name) VALUES (?)", (name,))
    db.commit()
    print("reserve:committed")
    notify(name, fail)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fail-notify", action="store_true")
    args = parser.parse_args()
    db = sqlite3.connect(":memory:", autocommit=False)
    try:
        db.execute("CREATE TABLE reservations (name TEXT NOT NULL)")
        db.commit()
        try:
            reserve(db, "Ada", args.fail_notify)
        except RuntimeError as error:
            print(f"result:error {error}")
        else:
            print("result:ok")
        count = db.execute("SELECT COUNT(*) FROM reservations").fetchone()[0]
        print(f"rows before close:{count}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
