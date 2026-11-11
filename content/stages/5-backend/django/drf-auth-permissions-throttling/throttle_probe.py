from unittest.mock import patch
import lab
from django.core.cache import cache
from rest_framework.throttling import ScopedRateThrottle

cache.clear()  # Only clear the disposable laboratory cache.
alice = lab.token_client(lab.ALICE_TOKEN)
bob = lab.token_client(lab.BOB_TOKEN)
for now, path in [(1000.0, "/exports/"), (1010.0, "/export-preview/"), (1020.0, "/exports/")]:
    with patch.object(ScopedRateThrottle, "timer", return_value=now):
        response = alice.get(path)
        print(int(now), response.status_code, "retry:", response.get("Retry-After", "-"))

with patch.object(ScopedRateThrottle, "timer", return_value=1020.0):
    print("Bob:", bob.get("/exports/").status_code)
with patch.object(ScopedRateThrottle, "timer", return_value=1060.0):
    print("Alice after expiry:", alice.get("/exports/").status_code)
