from collections.abc import Iterator
from io import StringIO
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient

app = FastAPI()
events: list[str] = []


def get_buffer() -> Iterator[StringIO]:
    buffer = StringIO("report")
    events.append("open")
    try:
        yield buffer
    finally:
        buffer.close()
        events.append("close")


def get_report(
    buffer: Annotated[StringIO, Depends(get_buffer)],
) -> Iterator[str]:
    events.append("prepare")
    try:
        yield buffer.read()
    finally:
        events.append(f"release report: buffer open={not buffer.closed}")


@app.get("/report")
def report(
    text: Annotated[str, Depends(get_report)], fail: bool = False,
) -> dict[str, str]:
    events.append("handler")
    if fail:
        raise HTTPException(status_code=409, detail="report rejected")
    return {"text": text}


if __name__ == "__main__":
    with TestClient(app) as client:
        for path in ("/report", "/report?fail=true"):
            events.clear()
            response = client.get(path)
            print(response.status_code, response.json())
            print(events)
