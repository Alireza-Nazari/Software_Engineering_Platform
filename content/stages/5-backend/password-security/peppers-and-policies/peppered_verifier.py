from dataclasses import dataclass, replace
import hashlib
import hmac
import secrets
import unicodedata

@dataclass(frozen=True)
class Record:
    key_id: str
    salt: bytes
    iterations: int
    verifier: bytes

def derive(password: str, key: bytes, salt: bytes, iterations: int) -> bytes:
    prepared = unicodedata.normalize("NFC", password).encode("utf-8")
    keyed = hmac.digest(key, prepared, "sha256")
    return hashlib.pbkdf2_hmac("sha256", keyed, salt, iterations)

def create(password: str, key_id: str, keys: dict[str, bytes]) -> Record:
    salt = secrets.token_bytes(16)
    iterations = 600_000
    verifier = derive(password, keys[key_id], salt, iterations)
    return Record(key_id, salt, iterations, verifier)

def verify(password: str, record: Record, keys: dict[str, bytes]) -> bool:
    # A missing key raises; it must never select an unpeppered fallback.
    key = keys[record.key_id]
    candidate = derive(password, key, record.salt, record.iterations)
    return hmac.compare_digest(candidate, record.verifier)

# `keys` stands in for the separate secret store; `record` stands in for the database row. Production uses separate permissions.
keys = {"k1": secrets.token_bytes(32), "k2": secrets.token_bytes(32)}
password = "violet rivers carry lanterns"
record = create(password, "k1", keys)
print(verify(password, record, keys))
print(verify("a different long phrase", record, keys))
relabeled = replace(record, key_id="k2")  # change only the label
print(verify(password, relabeled, keys))
if verify(password, record, keys):
    record = create(password, "k2", keys)
print(record.key_id, verify(password, record, keys))
try:
    verify(password, replace(record, key_id="k9"), keys)
except KeyError:
    print("missing key: refused")
