from fastapi import BackgroundTasks, FastAPI
from fastapi.testclient import TestClient

app = FastAPI()
events: list[str] = []


def record_notice(notice_id: int) -> None:
    events.append(f"task:{notice_id}")


@app.post("/notices/{notice_id}", status_code=202)
async def schedule_notice(
    notice_id: int, background_tasks: BackgroundTasks
) -> dict[str, str]:
    background_tasks.add_task(record_notice, notice_id)
    events.append("handler:return")
    return {"status": "scheduled"}


if __name__ == "__main__":
    with TestClient(app) as client:
        response = client.post("/notices/7")
        print(response.status_code, response.json())
        print(events)
