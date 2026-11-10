from typing import Annotated

from fastapi import FastAPI, Path, Query
from fastapi.testclient import TestClient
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
) -> dict[str, object]:
    return {
        "room_id": room_id,
        "reservation": reservation.model_dump(),
        "preview": preview,
    }


with TestClient(app) as client:
    good = client.post(
        "/rooms/7/reservations?preview=true",
        json={"guest": "Mina", "seats": 2},
    )
    print(good.status_code, good.json())
    for path, body in [
        ("/rooms/0/reservations", {"guest": "Mina", "seats": 2}),
        ("/rooms/7/reservations", {"guest": "Mina", "seats": 0}),
    ]:
        bad = client.post(path, json=body)
        print(bad.status_code, bad.json()["detail"][0]["loc"])
