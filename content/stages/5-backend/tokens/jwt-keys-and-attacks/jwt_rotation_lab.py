"""Offline RS256/JWKS teaching lab; no network requests or persistent keys."""

from datetime import datetime, timezone
from typing import Any

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from jwt.algorithms import RSAAlgorithm

ISSUER = "https://issuer.example"
AUDIENCE = "orders-api"
TOKEN_TYPE = "academy-access+jwt"
MAX_LIFETIME = 300


def public_jwk(private_key: rsa.RSAPrivateKey, kid: str) -> dict[str, Any]:
    result = RSAAlgorithm.to_jwk(private_key.public_key(), as_dict=True)
    return {**result, "kid": kid, "alg": "RS256", "use": "sig"}


def verify(token: str, trusted_keys: list[dict[str, Any]]) -> str:
    if len(token) > 8192:
        raise jwt.InvalidTokenError("token too large")
    header = jwt.get_unverified_header(token)
    if set(header) != {"alg", "kid", "typ"}:
        raise jwt.InvalidTokenError("unexpected header fields")
    if header["alg"] != "RS256" or header["typ"] != TOKEN_TYPE:
        raise jwt.InvalidTokenError("wrong algorithm or token type")
    kid = header["kid"]
    if not isinstance(kid, str) or not 1 <= len(kid) <= 64:
        raise jwt.InvalidTokenError("invalid kid")
    matches = [key for key in trusted_keys if key.get("kid") == kid]
    if len(matches) != 1:
        raise jwt.InvalidTokenError("unknown or ambiguous kid")
    key = matches[0]
    if (key.get("kty"), key.get("alg"), key.get("use")) != (
        "RSA", "RS256", "sig"
    ):
        raise jwt.InvalidTokenError("wrong key purpose")
    if "key_ops" in key and key["key_ops"] != ["verify"]:
        raise jwt.InvalidTokenError("wrong key operations")
    if any(name in key for name in ("d", "p", "q", "dp", "dq", "qi", "oth")):
        raise jwt.InvalidTokenError("private material in public key set")
    public = jwt.PyJWK.from_dict(key, algorithm="RS256").key
    if not isinstance(public, rsa.RSAPublicKey) or public.key_size < 2048:
        raise jwt.InvalidTokenError("RSA public key too small")
    claims = jwt.decode(
        token, public, algorithms=["RS256"], issuer=ISSUER, audience=AUDIENCE,
        options={"require": ["iss", "aud", "sub", "iat", "exp"]},
    )
    issued, expires = claims["iat"], claims["exp"]
    if type(issued) is not int or type(expires) is not int:
        raise jwt.InvalidTokenError("integer times required by this profile")
    if not 0 < expires - issued <= MAX_LIFETIME:
        raise jwt.InvalidTokenError("invalid token lifetime")
    subject = claims["sub"]
    if not isinstance(subject, str) or not subject:
        raise jwt.InvalidTokenError("nonempty subject required")
    return subject


def main() -> None:
    old = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    new = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    old_jwk, new_jwk = public_jwk(old, "old"), public_jwk(new, "new")
    now = int(datetime.now(timezone.utc).timestamp())
    claims = {
        "iss": ISSUER, "aud": AUDIENCE, "sub": "user-7",
        "iat": now, "exp": now + MAX_LIFETIME,
    }
    old_header = {"kid": "old", "typ": TOKEN_TYPE}
    old_token = jwt.encode(claims, old, algorithm="RS256", headers=old_header)
    new_token = jwt.encode(
        claims, new, algorithm="RS256", headers={"kid": "new", "typ": TOKEN_TYPE}
    )
    unsigned = jwt.encode(claims, "", algorithm="none", headers=old_header)
    symmetric = jwt.encode(
        claims, b"local-demo-only-secret-32-bytes!!!",
        algorithm="HS256", headers=old_header,
    )
    wrong_audience = jwt.encode(
        {**claims, "aud": "billing-api"}, old, algorithm="RS256", headers=old_header
    )
    expired = jwt.encode(
        {**claims, "iat": now - 600, "exp": now - 300},
        old, algorithm="RS256", headers=old_header,
    )
    injected_url = jwt.encode(
        claims, old, algorithm="RS256",
        headers={**old_header, "jku": "https://untrusted.example/keys"},
    )
    wrong_signature = jwt.encode(claims, new, algorithm="RS256", headers=old_header)
    jwks = {"keys": [old_jwk, new_jwk]}
    cases = [
        ("old / initial cache", old_token, [old_jwk]),
        ("new / stale cache", new_token, [old_jwk]),
        ("new / refreshed cache", new_token, jwks["keys"]),
        ("old / overlap", old_token, jwks["keys"]),
        ("alg none", unsigned, jwks["keys"]),
        ("HS256 on RS256 endpoint", symmetric, jwks["keys"]),
        ("wrong audience", wrong_audience, jwks["keys"]),
        ("expired", expired, jwks["keys"]),
        ("token-supplied URL", injected_url, jwks["keys"]),
        ("wrong signature", wrong_signature, jwks["keys"]),
        ("duplicate kid", old_token, [old_jwk, old_jwk]),
        ("old / removed key", old_token, [new_jwk]),
    ]
    for label, token, keys in cases:
        try:
            subject = verify(token, keys)
            print(f"{label}: accept {subject}")
        except jwt.InvalidTokenError as error:
            print(f"{label}: reject ({error})")


if __name__ == "__main__":
    main()
