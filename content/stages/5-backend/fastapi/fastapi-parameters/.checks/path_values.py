from fastapi import FastAPI
from fastapi.testclient import TestClient

app = FastAPI()


@app.get("/rooms/{room_id}")
def read_room(room_id: int) -> dict[str, int | str]:
    return {"room_id": room_id, "python_type": type(room_id).__name__}


with TestClient(app) as client:
    good = client.get("/rooms/7?room_id=99")
    print(good.status_code, good.json())
    bad = client.get("/rooms/seven")
    error = bad.json()["detail"][0]
    print(bad.status_code, error["loc"], error["type"])
