def classify(message: object) -> str:
    match message:
        case {"kind": "stock", "item": str(item), "count": int(count)} if item and type(count) is int and 1 <= count <= 20:
            return "Accept " + item + ": " + str(count)
        case {"kind": "ping"}:
            return "Pong"
        case _:
            return "Reject"

messages: list[object] = [
    {"kind": "stock", "item": "box", "count": 4, "source": "scanner"},
    {"kind": "stock", "item": "box", "count": 0},
    {"kind": "stock", "item": "box", "count": True},
    {"kind": "stock", "item": "", "count": 4},
    {"kind": "ping"},
    ["stock", "box", 4],
]
for message in messages:
    print(classify(message))
