import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

app = FastAPI()


class Batch(BaseModel):
    count: int = Field(gt=0)


@app.post("/batches", status_code=201)
def create_batch(batch: Batch) -> dict[str, int]:
    return {"accepted": batch.count}


def test_valid_batch() -> None:
    with TestClient(app) as client:
        response = client.post("/batches", json={"count": 2})
    assert response.status_code == 201
    assert response.json() == {"accepted": 2}
    print("valid:", response.status_code, response.json())


@pytest.mark.parametrize("payload", [{"count": 0}, {}])
def test_invalid_batch(payload: dict[str, int]) -> None:
    with TestClient(app) as client:
        response = client.post("/batches", json=payload)
    assert response.status_code == 422
    errors = response.json()["detail"]
    assert any(error["loc"] == ["body", "count"] for error in errors)
    print("invalid:", response.status_code, errors[0]["loc"])


def test_missing_route() -> None:
    with TestClient(app) as client:
        response = client.get("/missing")
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}
    print("missing:", response.status_code)
