import asyncio

from fastapi import BackgroundTasks
from starlette.responses import JSONResponse
from starlette.types import Message


async def demonstrate(handle_failure: bool) -> None:
    events: list[str] = []

    async def first() -> None:
        events.append("first")
        raise RuntimeError("notification unavailable")

    async def guarded_first() -> None:
        try:
            await first()
        except RuntimeError:
            # A production task would record the failure in monitoring.
            events.append("failure-recorded")

    async def second() -> None:
        events.append("second")

    async def send(message: Message) -> None:
        if message["type"] == "http.response.start":
            events.append(f"status:{message['status']}")
        elif message["type"] == "http.response.body":
            events.append("body-sent")

    async def receive() -> Message:
        return {"type": "http.request", "body": b"", "more_body": False}

    tasks = BackgroundTasks()
    tasks.add_task(guarded_first if handle_failure else first)
    tasks.add_task(second)
    response = JSONResponse({"status": "scheduled"}, status_code=202, background=tasks)
    try:
        await response({"type": "http"}, receive, send)
    except RuntimeError:
        events.append("exception-escaped")
    print("handled" if handle_failure else "unhandled", events)


if __name__ == "__main__":
    asyncio.run(demonstrate(False))
    asyncio.run(demonstrate(True))
