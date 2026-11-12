from dataclasses import dataclass

@dataclass(frozen=True)
class Subject:
    tenant: str
    active: bool

USERS = {
    "mina": Subject("north", True),
    "leo": Subject("north", False),
    "sam": Subject("south", True),
}
DOCUMENT_TENANTS = {"brief": "north"}
CONTENT = {"brief": "Planning draft"}
VIEWERS = {("brief", "mina"), ("brief", "leo"), ("brief", "sam")}

def read_document(user_id: str, document_id: str, action: str) -> str:
    subject = USERS.get(user_id)
    tenant = DOCUMENT_TENANTS.get(document_id)
    if subject is None or tenant is None or action != "read":
        raise PermissionError("denied")
    if not subject.active or subject.tenant != tenant:
        raise PermissionError("denied")
    if (document_id, user_id) not in VIEWERS:
        raise PermissionError("denied")
    return CONTENT[document_id]

def demo() -> None:
    for user_id in ("mina", "leo", "sam"):
        try:
            print(user_id, read_document(user_id, "brief", "read"))
        except PermissionError:
            print(user_id, "denied")
    VIEWERS.remove(("brief", "mina"))
    try:
        read_document("mina", "brief", "read")
    except PermissionError:
        print("mina after revocation: denied")

if __name__ == "__main__":
    demo()
