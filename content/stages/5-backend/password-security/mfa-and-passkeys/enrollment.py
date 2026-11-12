from datetime import UTC, datetime
from urllib.parse import parse_qs, urlparse

import pyotp

secret = pyotp.random_base32()
pending = pyotp.TOTP(secret)
uri = pending.provisioning_uri(
    name="learner@example.test", issuer_name="Practice App"
)
query = parse_qs(urlparse(uri).query)
print("secret length:", len(secret))
print("URI contains secret:", query["secret"] == [secret])

# Simulate scanning the URI and entering a code at a fixed time.
phone = pyotp.parse_uri(uri)
assert isinstance(phone, pyotp.TOTP)
instant = datetime.fromtimestamp(90, UTC)
confirmed = pending.verify(phone.at(instant), for_time=instant)
state = "active" if confirmed else "pending"
print("enrollment:", state)
