from datetime import UTC, datetime

import pyotp

totp = pyotp.TOTP("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")
last_step = 0


def accept(code: str, now: int) -> bool:
    global last_step
    current = now // 30
    for step in (current - 1, current, current + 1):  # the valid_window=1 steps
        matched = totp.verify(code, for_time=datetime.fromtimestamp(step * 30, UTC))
        if matched:
            if step <= last_step:
                return False
            last_step = step  # record the MATCHED step
            return True
    return False


old = totp.at(59)
print("first, old step code at t=59:", accept(old, 59))
print("replay, same code at t=60:", accept(old, 60))
