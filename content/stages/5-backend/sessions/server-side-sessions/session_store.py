from dataclasses import dataclass
import secrets

@dataclass(frozen=True)
class Session:
    account_id: int
    expires_at: int

class SessionStore:
    def __init__(self) -> None:
        self.records: dict[str, Session] = {}

    def issue_after_login(self, account_id: int, now: int, ttl: int) -> str:
        if ttl <= 0:
            raise ValueError("ttl must be positive")
        sid = secrets.token_urlsafe(32)
        while sid in self.records:
            sid = secrets.token_urlsafe(32)
        self.records[sid] = Session(account_id, now + ttl)
        return sid

    def resolve(self, sid: str | None, now: int) -> int | None:
        if sid is None:
            return None
        record = self.records.get(sid)
        if record is None:
            return None
        if now >= record.expires_at:
            self.records.pop(sid, None)
            return None
        return record.account_id

    def revoke(self, sid: str) -> None:
        self.records.pop(sid, None)

store = SessionStore()
phone = store.issue_after_login(42, now=100, ttl=30)
laptop = store.issue_after_login(42, now=100, ttl=30)
print("separate sessions:", phone != laptop)
print("missing:", store.resolve(None, now=101))
print("unknown:", store.resolve("unissued-demo", now=101))
print("phone:", store.resolve(phone, now=101))
store.revoke(laptop)
store.revoke(laptop)
print("laptop replay:", store.resolve(laptop, now=102))
print("phone before deadline:", store.resolve(phone, now=129))
print("phone at deadline:", store.resolve(phone, now=130))
