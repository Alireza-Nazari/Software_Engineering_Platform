from dataclasses import dataclass


@dataclass
class Document:
    owner: str
    body: str = "draft"


def can_edit(actor: str, doc: Document) -> bool:
    return actor == doc.owner


def unchecked_write(doc: Document, body: str) -> None:
    doc.body = body


def bad_web(actor: str, doc: Document, body: str) -> None:
    if not can_edit(actor, doc):
        raise PermissionError("denied")
    unchecked_write(doc, body)


def bad_job(actor: str, doc: Document, body: str) -> None:
    unchecked_write(doc, body)  # BUG: this path never calls can_edit.


def edit_document(actor: str, doc: Document, body: str) -> None:
    if not can_edit(actor, doc):
        raise PermissionError("denied")
    unchecked_write(doc, body)


def web(actor: str, doc: Document, body: str) -> None:
    edit_document(actor, doc, body)


def job(actor: str, doc: Document, body: str) -> None:
    edit_document(actor, doc, body)


for entry in (bad_web, bad_job, web, job, edit_document):
    doc = Document("alice")
    try:
        entry("bob", doc, "overwritten")
        result = "allowed"
    except PermissionError:
        result = "denied"
    print(entry.__name__, result, doc.body)

doc = Document("alice")
job("alice", doc, "revised")
print("owner job", doc.body)
