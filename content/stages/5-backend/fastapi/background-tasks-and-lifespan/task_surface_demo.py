from fastapi import BackgroundTasks, Depends, FastAPI
from fastapi.testclient import TestClient

app = FastAPI()
events: list[str] = []


def send_notice(notice_id: int, *, channel: str = "email") -> None:
    events.append(f"{channel}:{notice_id}")


def audit(tasks: BackgroundTasks) -> None:
    tasks.add_task(events.append, "audit")  # added by the dependency


@app.post("/notices/{notice_id}", status_code=202, dependencies=[Depends(audit)])
async def schedule(notice_id: int, tasks: BackgroundTasks) -> dict[str, str]:
    tasks.add_task(send_notice, notice_id, channel="sms")  # args and kwargs
    return {"status": "scheduled"}


if __name__ == "__main__":
    with TestClient(app) as client:
        client.post("/notices/7")
    print(events)
