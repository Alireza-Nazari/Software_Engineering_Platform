"""One issuer's teaching profile, checked with PyJWT 2.15.1."""

from dataclasses import dataclass
from datetime import datetime, timezone
from secrets import token_bytes, token_urlsafe

import jwt

ISSUER = "https://login.example.test"
AUDIENCE = "orders-api"


@dataclass(frozen=True)
class Principal:
    issuer: str
    subject: str
    token_id: str


def decode_access(token: str, key: bytes) -> Principal:
    claims: dict[str, object] = jwt.decode(
        token,
        key,
        algorithms=["HS256"],
        issuer=ISSUER,
        audience=AUDIENCE,
        leeway=0,
        options={"require": ["iss", "sub", "aud", "exp", "iat", "jti"]},
    )
    # This application requires whole seconds, not coercible strings or booleans.
    issued = claims["iat"]
    expires = claims["exp"]
    if type(issued) is not int or type(expires) is not int:
        raise jwt.InvalidTokenError("profile requires integer dates")
    if "nbf" in claims and type(claims["nbf"]) is not int:
        raise jwt.InvalidTokenError("profile requires integer nbf")
    if not 0 < expires - issued <= 300:
        raise jwt.InvalidTokenError("profile requires lifetime of 1 to 300 seconds")
    subject = claims["sub"]
    token_id = claims["jti"]
    if not isinstance(subject, str) or not subject:
        raise jwt.InvalidTokenError("profile requires nonempty sub")
    if not isinstance(token_id, str) or not token_id:
        raise jwt.InvalidTokenError("profile requires nonempty jti")
    return Principal(ISSUER, subject, token_id)


def demo_token(key: bytes) -> str:
    now = int(datetime.now(timezone.utc).timestamp())
    return jwt.encode(
        {"iss": ISSUER, "sub": "user-42", "aud": AUDIENCE,
         "iat": now - 10, "exp": now + 120, "jti": token_urlsafe(24)},
        key,
        algorithm="HS256",
    )


if __name__ == "__main__":
    demo_key = token_bytes(32)
    principal = decode_access(demo_token(demo_key), demo_key)
    print(principal.issuer, principal.subject)
