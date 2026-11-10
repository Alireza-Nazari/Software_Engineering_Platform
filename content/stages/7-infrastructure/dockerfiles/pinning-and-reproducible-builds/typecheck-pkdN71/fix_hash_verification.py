from hashlib import sha256

def accepts(payload: bytes, approved: set[str]) -> bool:
    return sha256(payload).hexdigest() in approved
