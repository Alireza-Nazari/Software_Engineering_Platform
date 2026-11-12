from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

app = FastAPI()
calls = 0


def next_ticket() -> int:
    global calls
    calls += 1
    return calls


@app.get("/tickets")
def tickets(
    first: Annotated[int, Depends(next_ticket)],
    again: Annotated[int, Depends(next_ticket)],
    fresh: Annotated[int, Depends(next_ticket, use_cache=False)],
) -> list[int]:
    return [first, again, fresh]


if __name__ == "__main__":
    with TestClient(app) as client:
        print(client.get("/tickets").json())
        print(client.get("/tickets").json())
    print("provider calls:", calls)
