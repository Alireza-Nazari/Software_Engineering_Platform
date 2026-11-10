from collections.abc import Callable

Handler = Callable[[bool], tuple[int, str]]
events: list[str] = []

def handler(is_open: bool) -> tuple[int, str]:
    events.append("handler")
    return 200, "certificate"

def gate(next_handler: Handler) -> Handler:
    def wrapped(is_open: bool) -> tuple[int, str]:
        events.append("gate before")
        if not is_open:
            events.append("gate reject")
            return 503, "closed"
        response = next_handler(is_open)
        events.append("gate after")
        return response
    return wrapped

def audit(next_handler: Handler) -> Handler:
    def wrapped(is_open: bool) -> tuple[int, str]:
        events.append("audit before")
        response = next_handler(is_open)
        events.append(f"audit after {response[0]}")
        return response
    return wrapped

app = audit(gate(handler))
for is_open in (True, False):
    events.clear()
    print(app(is_open))
    print(" > ".join(events))

events.clear()
print(gate(audit(handler))(False))
print(" > ".join(events))
