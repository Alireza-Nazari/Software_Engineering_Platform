from collections.abc import AsyncIterator

from fastapi import BackgroundTasks, Depends, FastAPI
from fastapi.testclient import TestClient

events: list[str] = []


async def get_session() -> AsyncIterator[str]:
    events.append("open")
    try:
        yield "session"
    finally:
        events.append("close")


def use_session(session: str) -> None:
    events.append("task")


app = FastAPI()


@app.post("/default")
async def default_scope(
    tasks: BackgroundTasks, session: str = Depends(get_session)
) -> dict[str, str]:
    tasks.add_task(use_session, session)
    return {"status": "ok"}


@app.post("/function")
async def function_scope(
    tasks: BackgroundTasks, session: str = Depends(get_session, scope="function")
) -> dict[str, str]:
    tasks.add_task(use_session, session)
    return {"status": "ok"}


if __name__ == "__main__":
    with TestClient(app) as client:
        client.post("/default")
        print("default ", events)
        events.clear()
        client.post("/function")
        print("function", events)
