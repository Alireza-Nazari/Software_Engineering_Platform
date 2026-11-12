from datetime import UTC, datetime

import pyotp

# Public test data from RFC 6238, never an account secret.
SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
totp = pyotp.TOTP(SECRET)
code = totp.at(59)
at_59 = datetime.fromtimestamp(59, UTC)
at_60 = datetime.fromtimestamp(60, UTC)
print(code)
print(totp.verify(code, for_time=at_59))
print(totp.verify(code, for_time=at_60))
print(totp.verify(code, for_time=at_60, valid_window=1))
print(pyotp.TOTP(SECRET, digits=8).at(59))
