from datetime import UTC, datetime

import pyotp

totp = pyotp.TOTP("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")
code = totp.at(59)
instant = datetime.fromtimestamp(59, UTC)
first_request = totp.verify(code, for_time=instant)
second_request = totp.verify(code, for_time=instant)
print(first_request, second_request)
print("time step:", 59 // totp.interval)
