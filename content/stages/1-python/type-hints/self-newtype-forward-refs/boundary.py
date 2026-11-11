from typing import NewType

MemberId = NewType("MemberId", int)
BookId = NewType("BookId", int)


def parse_member_id(text: str) -> MemberId:
    value = int(text)
    if value <= 0:
        raise ValueError("member ID must be positive")
    return MemberId(value)


def checkout(member: MemberId, book: BookId) -> str:
    return f"member={member}, book={book}"


print(checkout(parse_member_id("1007"), BookId(62)))
try:
    parse_member_id("0")
except ValueError as error:
    print(error)
print(MemberId(-1))  # NewType itself does not validate.
