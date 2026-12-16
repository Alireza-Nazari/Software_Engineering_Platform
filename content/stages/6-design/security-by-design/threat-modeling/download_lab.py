owners: dict[int, str] = {41: "alice", 42: "bob"}
contents: dict[int, str] = {41: "Alice example", 42: "Bob example"}
content_reads: list[int] = []


def read_content(document_id: int) -> str:
    content_reads.append(document_id)
    return contents[document_id]


def download(user: str | None, document_id: int) -> str:
    owner = owners.get(document_id)
    if user is None or owner is None or user != owner:
        raise PermissionError("denied")
    return read_content(document_id)


def verify() -> None:
    cases: list[tuple[str | None, int, bool]] = [
        ("bob", 42, True),
        ("alice", 41, True),
        ("alice", 42, False),
        (None, 42, False),
        ("bob", 999, False),
        (None, 999, False),
    ]
    for user, document_id, expected in cases:
        content_reads.clear()
        try:
            result = download(user, document_id)
        except PermissionError:
            allowed = False
        else:
            allowed = True
            assert result == contents[document_id]
        assert allowed == expected
        assert content_reads == ([document_id] if expected else [])
        print(f"{user}/{document_id}: {'allow' if allowed else 'deny'}")
    print(f"{len(cases)} cases passed; denied requests read no contents")


if __name__ == "__main__":
    verify()
