import sqlite3
from datetime import UTC, datetime

import pyotp


def accept_current_step(
    db: sqlite3.Connection,
    credential_id: str,
    totp: pyotp.TOTP,
    submitted: str,
    now: int,
) -> bool:
    """Demonstrate code verification plus atomic replay prevention."""
    if now < 0:
        return False
    if not (
        len(submitted) == totp.digits
        and submitted.isascii()
        and submitted.isdigit()
    ):
        return False
    # No clock tolerance in this small example.
    instant = datetime.fromtimestamp(now, UTC)
    if not totp.verify(submitted, for_time=instant, valid_window=0):
        return False
    step = now // totp.interval
    with db:
        result = db.execute(
            "UPDATE factors SET last_step = ? "
            "WHERE credential_id = ? AND last_step < ?",
            (step, credential_id, step),
        )
    return result.rowcount == 1


def main() -> None:
    with sqlite3.connect(":memory:") as db:
        db.execute(
            "CREATE TABLE factors ("
            "credential_id TEXT PRIMARY KEY, last_step INTEGER NOT NULL)"
        )
        # A previously confirmed enrollment; state belongs to this credential.
        db.execute("INSERT INTO factors VALUES (?, ?)", ("alice-phone", -1))
        db.commit()
        totp = pyotp.TOTP("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")
        code = totp.at(59)
        print("first:", accept_current_step(db, "alice-phone", totp, code, 59))
        print("replay:", accept_current_step(db, "alice-phone", totp, code, 59))
        print("invalid:", accept_current_step(db, "alice-phone", totp, "abcdef", 60))
        print("next:", accept_current_step(db, "alice-phone", totp, totp.at(60), 60))


if __name__ == "__main__":
    main()
