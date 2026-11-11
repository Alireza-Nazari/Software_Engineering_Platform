from typing import Annotated

from fastapi import Body, FastAPI
from fastapi.testclient import TestClient

app = FastAPI()


@app.post("/bare")
def bare(seats: Annotated[int, Body(gt=0)]) -> dict[str, int]:
    return {"seats": seats}


@app.post("/wrapped")
def wrapped(seats: Annotated[int, Body(gt=0, embed=True)]) -> dict[str, int]:
    return {"seats": seats}


with TestClient(app) as client:
    for path, payload in [("/bare", 2), ("/wrapped", {"seats": 2})]:
        response = client.post(path, json=payload)
        print(path, response.status_code, response.json())
    wrong = client.post("/wrapped", json=2)
    print("wrong shape", wrong.status_code, wrong.json()["detail"][0]["loc"])
