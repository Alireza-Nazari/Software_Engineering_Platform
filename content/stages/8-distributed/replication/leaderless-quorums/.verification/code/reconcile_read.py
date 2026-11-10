type Entry = tuple[int, str]

def read_note(replies: dict[str, Entry], required: int) -> Entry:
    if required < 1:
        raise ValueError("R must be positive")
    if len(replies) < required:
        raise TimeoutError("not enough distinct read replies")
    return max(replies.values(), key=lambda entry: entry[0])

replies: dict[str, Entry] = {
    "C": (6, "front door"),
    "B": (7, "side door"),
}
print("first reply:", next(iter(replies.values())))
print("reconciled:", read_note(replies, 2))
try:
    read_note({"C": replies["C"]}, 2)
except TimeoutError as error:
    print(type(error).__name__ + ":", error)
