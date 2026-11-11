from typing import Annotated

from fastapi import Body, FastAPI
from fastapi.testclient import TestClient

app = FastAPI()


@app.post("/broken")
def broken(seats: int) -> dict[str, int]:
    return {"seats": seats}


@app.post("/fixed")
def fixed(seats: Annotated[int, Body(gt=0, embed=True)]) -> dict[str, int]:
    return {"seats": seats}


with TestClient(app) as client:
    bad = client.post("/broken", json={"seats": 2})
    error = bad.json()["detail"][0]
    print(bad.status_code, error["loc"], error["type"])
    good = client.post("/fixed", json={"seats": 2})
    print(good.status_code, good.json())
