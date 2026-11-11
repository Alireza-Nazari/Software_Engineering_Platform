from typing import NewType

MemberId = NewType("MemberId", int)
BookId = NewType("BookId", int)


def checkout(member: MemberId, book: BookId) -> str:
    return f"member={member}, book={book}"


raw = int("1007")
member = MemberId(raw)
book = BookId(62)
print(checkout(member, book))
print(member is raw, type(member).__name__)
print(member + 1)
