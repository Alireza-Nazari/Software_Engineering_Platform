from typing import Annotated

from fastapi import Body, FastAPI

app = FastAPI()

@app.post("/reservations")
def reserve(seats: Annotated[int, Body(embed=True, gt=0)]) -> dict[str, int]:
    return {"seats": seats}

from fastapi.testclient import TestClient


def test_expected_json() -> None:
    with TestClient(app) as client:
        response = client.post("/reservations", json={"seats": 2})
        assert response.status_code == 200
        assert response.json() == {"seats": 2}

def test_wrong_source() -> None:
    with TestClient(app) as client:
        response = client.post("/reservations?seats=2")
        assert response.status_code == 422
        assert response.json()["detail"][0]["loc"][0] == "body"

def test_body_wins_over_query() -> None:
    with TestClient(app) as client:
        response = client.post("/reservations?seats=99", json={"seats": 3})
        assert response.status_code == 200
        assert response.json() == {"seats": 3}

def test_invalid_and_wrong_shape() -> None:
    with TestClient(app) as client:
        for payload in [{"seats": 0}, {"seats": -1}, {"seats": "many"}, 2]:
            response = client.post("/reservations", json=payload)
            assert response.status_code == 422
            assert response.json()["detail"][0]["loc"] == ["body", "seats"]

if __name__ == "__main__":
    test_expected_json()
    test_wrong_source()
    test_body_wins_over_query()
    test_invalid_and_wrong_shape()
    print("4 checks passed")
