from dataclasses import dataclass


@dataclass
class Document:
    owner: str
    body: str = "draft"


def edit_trusting_request(actor: str, doc: Document, body: str, owner: str) -> None:
    # BUG: `owner` comes from the request, so the caller picks the answer.
    if actor != owner:
        raise PermissionError("denied")
    doc.body = body


def edit_save_then_check(actor: str, doc: Document, body: str) -> None:
    # BUG: the effect happens before the check.
    doc.body = body
    if actor != doc.owner:
        raise PermissionError("denied")


def edit_checked(actor: str, doc: Document, body: str) -> None:
    if actor != doc.owner:
        raise PermissionError("denied")
    doc.body = body


doc = Document("alice")
edit_trusting_request("bob", doc, "bob was here", owner="bob")
print("trusts request owner:", doc.body)

doc = Document("alice")
try:
    edit_save_then_check("bob", doc, "bob was here")
except PermissionError:
    print("save then check: raised, body is", doc.body)

doc = Document("alice")
try:
    edit_checked("bob", doc, "bob was here")
except PermissionError:
    print("check then save: raised, body is", doc.body)
