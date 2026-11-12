from dataclasses import dataclass
from hashlib import sha256
from secrets import token_urlsafe
from typing import NotRequired, TypedDict

class Info(TypedDict):
    active: bool
    sub: NotRequired[str]
    aud: NotRequired[str]
    scope: NotRequired[str]
    exp: NotRequired[int]

@dataclass
class Record:
    sub: str
    aud: str
    scope: str
    exp: int
    revoked: bool = False

records: dict[str, Record] = {}

def fingerprint(token: str) -> str:
    return sha256(token.encode("utf-8")).hexdigest()

def issue(now: int) -> str:
    token = token_urlsafe(32)
    while fingerprint(token) in records:
        token = token_urlsafe(32)
    records[fingerprint(token)] = Record(
        "user-17", "orders-api", "orders:read", now + 60
    )
    return token

def inspect(token: str, now: int, caller: str) -> Info:
    row = records.get(fingerprint(token))
    if row is None or row.revoked or now >= row.exp:
        return {"active": False}
    if row.aud != caller:
        return {"active": False}
    return {"active": True, "sub": row.sub, "aud": row.aud,
            "scope": row.scope, "exp": row.exp}

def revoke(token: str) -> None:
    row = records.get(fingerprint(token))
    if row is not None:
        row.revoked = True

token = issue(100)
print(inspect(token, 100, "orders-api"))
print("other API:", inspect(token, 100, "billing-api"))
print("at expiry:", inspect(token, 160, "orders-api"))
revoke(token)
print("after revoke:", inspect(token, 101, "orders-api"))
print("unknown:", inspect("not-issued", 101, "orders-api"))
