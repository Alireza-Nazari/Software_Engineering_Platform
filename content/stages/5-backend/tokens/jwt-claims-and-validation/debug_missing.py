"""Reproduce the difference between checking exp and requiring exp."""

from datetime import datetime, timezone
from secrets import token_bytes

import jwt

from jwt_profile import AUDIENCE, ISSUER, decode_access

demo_key = token_bytes(32)
now = int(datetime.now(timezone.utc).timestamp())
token = jwt.encode(
    {"iss": ISSUER, "sub": "user-42", "aud": AUDIENCE,
     "iat": now - 10, "jti": "debug-token-1"},
    demo_key,
    algorithm="HS256",
)
# Intentionally incomplete validation: exp is checked only when it is present.
claims = jwt.decode(
    token, demo_key, algorithms=["HS256"], issuer=ISSUER, audience=AUDIENCE
)
print("loose validator accepted:", claims["sub"])
try:
    decode_access(token, demo_key)
except jwt.MissingRequiredClaimError as error:
    print("strict validator requires:", error.claim)
