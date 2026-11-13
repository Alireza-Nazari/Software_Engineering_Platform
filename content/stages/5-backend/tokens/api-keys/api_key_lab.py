"""Offline API-key lifecycle model; no network, accounts, or paid APIs."""

from dataclasses import dataclass, replace
from hashlib import sha256
import re
import secrets


@dataclass(frozen=True)
class KeyRecord:
    key_id: str
    digest: bytes
    owner: str
    scopes: frozenset[str]
    expires_at: int
    revoked: bool = False


class KeyStore:
    def __init__(self) -> None:
        self.records: dict[str, KeyRecord] = {}

    def issue(
        self, owner: str, scopes: frozenset[str], now: int, expires_at: int
    ) -> tuple[str, str]:
        # Only a trusted, authorized administrator calls this method.
        allowed = frozenset({"reports:read", "reports:write"})
        if not owner or not scopes or not scopes <= allowed or expires_at <= now:
            raise ValueError("invalid issuance policy")
        key_id = secrets.token_hex(8)
        while key_id in self.records:
            key_id = secrets.token_hex(8)
        token = f"sea_test_{key_id}.{secrets.token_urlsafe(32)}"
        self.records[key_id] = KeyRecord(
            key_id, sha256(token.encode("ascii")).digest(),
            owner, scopes, expires_at,
        )
        return key_id, token

    def authenticate(self, token: str, now: int) -> KeyRecord | None:
        # Bound work before parsing; accept exactly our issued format.
        if len(token) != 69:
            return None
        match = re.fullmatch(r"sea_test_([0-9a-f]{16})\.[A-Za-z0-9_-]{43}", token)
        if match is None:
            return None
        record = self.records.get(match.group(1))
        if record is None:
            return None
        candidate = sha256(token.encode("ascii")).digest()
        if not secrets.compare_digest(candidate, record.digest):
            return None
        if record.revoked or now >= record.expires_at:
            return None
        return record

    def permits(
        self, token: str, required: str, resource_owner: str, now: int
    ) -> bool:
        record = self.authenticate(token, now)
        return (
            record is not None
            and record.owner == resource_owner
            and required in record.scopes
        )

    def revoke(self, key_id: str) -> None:
        self.records[key_id] = replace(self.records[key_id], revoked=True)


def main() -> None:
    store = KeyStore()
    scopes = frozenset({"reports:read"})
    old_id, old = store.issue("acme", scopes, now=100, expires_at=200)
    print("read own:", store.permits(old, "reports:read", "acme", 110))
    print("write own:", store.permits(old, "reports:write", "acme", 110))
    print("read other:", store.permits(old, "reports:read", "other", 110))

    changed = old[:-1] + ("A" if old[-1] != "A" else "B")
    print("wrong secret:", store.authenticate(changed, 110) is not None)
    print("digest as key:", store.authenticate(store.records[old_id].digest.hex(), 110) is not None)

    _, new = store.issue("acme", scopes, now=120, expires_at=300)
    print("overlap:", store.permits(old, "reports:read", "acme", 130),
          store.permits(new, "reports:read", "acme", 130))
    store.revoke(old_id)
    print("after revoke:", store.permits(old, "reports:read", "acme", 140),
          store.permits(new, "reports:read", "acme", 140))
    print("at expiry:", store.permits(new, "reports:read", "acme", 300))


if __name__ == "__main__":
    main()
