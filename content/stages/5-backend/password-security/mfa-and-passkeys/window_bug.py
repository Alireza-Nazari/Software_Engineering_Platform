from datetime import UTC, datetime

import pyotp

totp = pyotp.TOTP("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")
last_step = 0  # in-memory watermark; the step 59 // 30 is 1


def accept(code: str, now: int) -> bool:
    global last_step
    instant = datetime.fromtimestamp(now, UTC)
    if not totp.verify(code, for_time=instant, valid_window=1):
        return False
    step = now // 30  # BUG: the server's current step, not the matched step
    if step <= last_step:
        return False
    last_step = step
    return True


old = totp.at(59)  # step 1 code
print("first, old step code at t=59:", accept(old, 59))
print("replay, same code at t=60:", accept(old, 60))
