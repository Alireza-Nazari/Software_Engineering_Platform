"""Sequential teaching model, CPython 3.13; not a production authenticator.

Record labels replace encoded password hashes. The injected verifier handles
verification; the demo double always rejects and handles no real credentials.
Time is a nonnegative, nondecreasing integer supplied by the caller.
"""

from collections.abc import Callable
from dataclasses import dataclass


class Window:
    def __init__(self, limit: int, seconds: int) -> None:
        if limit < 1 or seconds < 1:
            raise ValueError("positive limit and duration required")
        self.limit = limit
        self.seconds = seconds
        self.records: dict[str, tuple[int, int]] = {}

    def take(self, key: str, now: int) -> tuple[bool, int]:
        count, expires = self.records.get(key, (0, now + self.seconds))
        if now >= expires:
            count, expires = 0, now + self.seconds
        if count >= self.limit:
            return False, expires - now
        self.records[key] = (count + 1, expires)
        return True, 0


@dataclass(frozen=True)
class Reply:
    status: int
    message: str
    retry_after: int = 0


class LoginGuard:
    def __init__(self, records: dict[str, str]) -> None:
        self.records = dict(records)
        self.accounts = Window(limit=2, seconds=10)
        self.sources = Window(limit=3, seconds=10)

    def attempt(
        self,
        identifier: str,
        source: str,
        now: int,
        verify: Callable[[str], bool],
    ) -> Reply:
        # Inputs are already validated and canonicalized. Source is trusted.
        # Every source-admitted request spends source capacity, even if its
        # account budget subsequently denies it. No rollback is intended.
        source_ok, retry = self.sources.take(source, now)
        if not source_ok:
            return Reply(429, "Try again later", retry)
        account_ok, retry = self.accounts.take(identifier, now)
        if not account_ok:
            return Reply(429, "Try again later", retry)

        record = self.records.get(identifier)
        matched = verify(record if record is not None else "dummy-record")
        if record is not None and matched:
            return Reply(200, "Authenticated")
        return Reply(400, "Sign-in failed")


def main() -> None:
    calls: list[str] = []

    def reject(record: str) -> bool:
        calls.append(record)
        return False

    # Separate scenarios start with fresh budgets.
    guard = LoginGuard({"mira": "real-record"})
    rotating_source = [
        guard.attempt("mira", source, 0, reject).status
        for source in ("source-a", "source-b", "source-c")
    ]
    print("rotating source:", rotating_source)

    guard = LoginGuard({"mira": "real-record"})
    rotating_account = [
        guard.attempt(identifier, "source-a", 0, reject).status
        for identifier in ("mira", "lee", "sam", "jo")
    ]
    print("rotating account:", rotating_account)

    guard = LoginGuard({"mira": "real-record"})
    unknown = [
        guard.attempt("unknown", source, 0, reject).status
        for source in ("source-a", "source-b", "source-c")
    ]
    print("unknown account:", unknown)
    print("after expiration:", guard.attempt("unknown", "source-a", 10, reject).status)
    print("verification calls:", len(calls))


if __name__ == "__main__":
    main()
