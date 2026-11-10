def resolve(helper_versions: list[str], helper_pin: str | None) -> dict[str, str]:
    selected = helper_pin if helper_pin is not None else helper_versions[-1]
    if selected not in helper_versions:
        raise ValueError("pinned helper unavailable")
    return {"app-lib": "2.0", "helper": selected}

monday = ["1.0"]
friday = ["1.0", "1.1"]
print("partial Monday:", resolve(monday, None))
print("partial Friday:", resolve(friday, None))
print("locked Friday:", resolve(friday, "1.0"))
