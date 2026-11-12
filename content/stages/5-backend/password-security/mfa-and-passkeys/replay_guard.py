import hmac
import sqlite3
from datetime import UTC, datetime

import pyotp


def matched_step(totp: pyotp.TOTP, submitted: str, now: int, window: int) -> int | None:
    """Return the step whose code matches, or None. verify() only returns a bool."""
    for offset in range(-window, window + 1):
        if hmac.compare_digest(submitted, totp.at(now, offset)):
            return now // totp.interval + offset
    return None


def accept_code(
    db: sqlite3.Connection,
    credential_id: str,
    totp: pyotp.TOTP,
    submitted: str,
    now: int,
    window: int = 0,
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
    step = matched_step(totp, submitted, now, window)
    if step is None:
        return False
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
        print("first:", accept_code(db, "alice-phone", totp, code, 59))
        print("replay:", accept_code(db, "alice-phone", totp, code, 59))
        print("invalid:", accept_code(db, "alice-phone", totp, "abcdef", 60))
        print("next:", accept_code(db, "alice-phone", totp, totp.at(60), 60))
        # Step 1's code is still inside the window at second 60, but step 2 won.
        print("older:", accept_code(db, "alice-phone", totp, code, 60, window=1))


if __name__ == "__main__":
    main()
