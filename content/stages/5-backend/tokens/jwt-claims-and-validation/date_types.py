"""Compare PyJWT's date conversion with the application's integer-only rule."""

from datetime import datetime, timezone
from secrets import token_bytes

import jwt

from jwt_profile import AUDIENCE, ISSUER, decode_access

demo_key = token_bytes(32)
now = int(datetime.now(timezone.utc).timestamp())
token = jwt.encode(
    {"iss": ISSUER, "sub": "user-42", "aud": AUDIENCE,
     "iat": str(now - 10), "exp": now + 120, "jti": "date-demo-1"},
    demo_key,
    algorithm="HS256",
)
claims = jwt.decode(
    token, demo_key, algorithms=["HS256"], issuer=ISSUER, audience=AUDIENCE,
    options={"strict_aud": True, "require": ["iss", "sub", "aud", "exp", "iat", "jti"]},
)
print("jwt.decode accepted iat type:", type(claims["iat"]).__name__)
try:
    decode_access(token, demo_key)
except jwt.InvalidTokenError as error:
    print("decode_access rejected:", error)
