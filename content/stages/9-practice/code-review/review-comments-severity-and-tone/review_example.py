def is_active(now: int, expires_at: int) -> bool:
    return now <= expires_at


now, expires_at = 60, 60
actual = is_active(now, expires_at)
print(f"Evidence: is_active({now}, {expires_at}) = {actual}; expected False.")
print("Required: reject equality and cover both neighboring times.")
print("Optional: rename the parameters to make the seconds unit explicit.")
