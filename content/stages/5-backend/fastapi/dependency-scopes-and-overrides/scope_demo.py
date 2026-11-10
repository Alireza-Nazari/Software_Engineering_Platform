from collections.abc import AsyncIterator
from io import StringIO
from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.responses import StreamingResponse
from fastapi.testclient import TestClient

app = FastAPI()
events: list[str] = []


async def get_buffer() -> AsyncIterator[StringIO]:
    buffer = StringIO("report")
    events.append("open")
    try:
        yield buffer
    finally:
        buffer.close()
        events.append("close")


async def chunks(buffer: StringIO) -> AsyncIterator[str]:
    events.append("stream")
    # Report the lifetime bug without crashing the demonstration.
    yield "CLOSED" if buffer.closed else buffer.read()


@app.get("/function")
async def early(
    buffer: Annotated[StringIO, Depends(get_buffer, scope="function")],
) -> StreamingResponse:
    events.append("handler")
    return StreamingResponse(chunks(buffer), media_type="text/plain")


@app.get("/request")
async def late(
    buffer: Annotated[StringIO, Depends(get_buffer, scope="request")],
) -> StreamingResponse:
    events.append("handler")
    return StreamingResponse(chunks(buffer), media_type="text/plain")


if __name__ == "__main__":
    with TestClient(app) as client:
        for path in ("/function", "/request"):
            events.clear()
            response = client.get(path)
            print(path, response.text)
            print(events)
