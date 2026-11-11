from typing import Annotated

from fastapi import FastAPI, Path, Query
from pydantic import BaseModel, Field

app = FastAPI()

class Reservation(BaseModel):
    guest: str
    seats: int = Field(gt=0)

@app.post("/rooms/{room_id}/reservations")
def reserve(
    room_id: Annotated[int, Path(gt=0)],
    reservation: Reservation,
    preview: Annotated[bool, Query()] = False,
    tags: Annotated[list[str] | None, Query()] = None,
) -> dict[str, object]:
    return {
        "room_id": room_id,
        "guest": reservation.guest,
        "seats": reservation.seats,
        "preview": preview,
        "tags": tags,
    }

from fastapi.testclient import TestClient


def test_defaults_and_lower_boundary() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/rooms/1/reservations", json={"guest": "Ari", "seats": 1}
        )
        assert response.status_code == 200
        assert response.json() == {
            "room_id": 1, "guest": "Ari", "seats": 1,
            "preview": False, "tags": None,
        }

def test_query_values_and_source_separation() -> None:
    with TestClient(app) as client:
        response = client.post(
            "/rooms/7/reservations?room_id=99&preview=true&tags=quiet&tags=window",
            json={"guest": "Mina", "seats": 2},
        )
        assert response.status_code == 200
        assert response.json() == {
            "room_id": 7, "guest": "Mina", "seats": 2,
            "preview": True, "tags": ["quiet", "window"],
        }

def test_validation_locations() -> None:
    cases = [
        ("/rooms/0/reservations", {"guest": "Ari", "seats": 1}, ["path", "room_id"]),
        ("/rooms/no/reservations", {"guest": "Ari", "seats": 1}, ["path", "room_id"]),
        ("/rooms/1/reservations", {"guest": "Ari", "seats": 0}, ["body", "seats"]),
        ("/rooms/1/reservations?seats=2", {"guest": "Ari"}, ["body", "seats"]),
        ("/rooms/1/reservations?preview=maybe", {"guest": "Ari", "seats": 1}, ["query", "preview"]),
    ]
    with TestClient(app) as client:
        for path, payload, location in cases:
            response = client.post(path, json=payload)
            assert response.status_code == 422
            assert response.json()["detail"][0]["loc"] == location

def test_model_is_required_and_unwrapped() -> None:
    with TestClient(app) as client:
        assert client.post("/rooms/1/reservations").status_code == 422
        wrapped = {"reservation": {"guest": "Ari", "seats": 1}}
        assert client.post("/rooms/1/reservations", json=wrapped).status_code == 422

if __name__ == "__main__":
    test_defaults_and_lower_boundary()
    test_query_values_and_source_separation()
    test_validation_locations()
    test_model_is_required_and_unwrapped()
    print("4 checks passed")
