from contextvars import ContextVar

request_id: ContextVar[str] = ContextVar("request_id", default="-")


def handle() -> None:
    token = request_id.set("req-A")
    try:
        print("inside", request_id.get())
        raise ValueError("bad order")
    finally:
        request_id.reset(token)


outer = request_id.set("outer")
try:
    try:
        handle()
    except ValueError:
        print("after failure", request_id.get())
finally:
    request_id.reset(outer)
print("outside", request_id.get())
