def allowed(subject: str, action: str, owner: str) -> bool:
    return subject == owner and action in {"read", "edit"}


print(allowed("alice", "edit", "alice"))
print(allowed("bob", "edit", "alice"))
print(allowed("alice", "delete", "alice"))
