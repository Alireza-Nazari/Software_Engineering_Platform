"""Standard-library connection resolver used by the lesson and GraphQL demo."""

from base64 import b64decode, b64encode
from binascii import Error
from typing import TypedDict

class Issue(TypedDict):
    id: int

class Edge(TypedDict):
    node: Issue
    cursor: str

class PageInfo(TypedDict):
    startCursor: str | None
    endCursor: str | None
    hasNextPage: bool
    hasPreviousPage: bool

class Connection(TypedDict):
    edges: list[Edge]
    pageInfo: PageInfo

def encode(key: int) -> str:
    return b64encode(f"v1:{key}".encode("ascii")).decode("ascii")

def decode(cursor: str) -> int:
    try:
        if len(cursor) > 128:
            raise ValueError
        version, value = b64decode(cursor, validate=True).decode("ascii").split(":")
        if version != "v1" or not value.isascii() or not value.isdecimal():
            raise ValueError
        key = int(value)
        if key <= 0 or str(key) != value:
            raise ValueError
        return key
    except (ValueError, Error, UnicodeError):
        raise ValueError("Invalid cursor") from None

def connection(ids: list[int], first: int, after: str | None = None) -> Connection:
    if not 0 <= first <= 100:
        raise ValueError("first must be between 0 and 100")
    boundary = decode(after) if after is not None else None
    eligible = sorted(key for key in ids if boundary is None or key > boundary)
    fetched = eligible[:first + 1]
    edges: list[Edge] = [
        {"node": {"id": key}, "cursor": encode(key)} for key in fetched[:first]
    ]
    return {
        "edges": edges,
        "pageInfo": {
            "startCursor": edges[0]["cursor"] if edges else None,
            "endCursor": edges[-1]["cursor"] if edges else None,
            "hasNextPage": len(fetched) > first,
            "hasPreviousPage": False,
        },
    }



def main() -> None:
    ids = [10, 20, 30, 40]
    page = connection(ids, first=2)
    print([edge["node"]["id"] for edge in page["edges"]], page["pageInfo"])
    page = connection(ids, first=2, after=page["pageInfo"]["endCursor"])
    print([edge["node"]["id"] for edge in page["edges"]], page["pageInfo"])
    print(connection(ids, first=2, after=encode(40)))


if __name__ == "__main__":
    main()
