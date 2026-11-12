"""Authenticate first, then authorize access to a specific order."""

from secrets import token_bytes

import jwt

from jwt_profile import ISSUER, decode_access, demo_token


def read_order(token: str, key: bytes, owner: tuple[str, str]) -> int:
    try:
        principal = decode_access(token, key)
    except jwt.InvalidTokenError:
        return 401
    if (principal.issuer, principal.subject) != owner:
        return 403
    return 200


if __name__ == "__main__":
    demo_key = token_bytes(32)
    token = demo_token(demo_key)
    print("own order:", read_order(token, demo_key, (ISSUER, "user-42")))
    print("other order:", read_order(token, demo_key, (ISSUER, "user-99")))
    print("bad token:", read_order("broken", demo_key, (ISSUER, "user-42")))
