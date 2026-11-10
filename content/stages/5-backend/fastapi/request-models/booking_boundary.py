from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field


class Booking(BaseModel):
    seats: int = Field(ge=1, le=6)


app = FastAPI()
calls: list[int] = []


@app.post("/bookings")
def create_booking(booking: Booking) -> dict[str, int]:
    calls.append(booking.seats)
    return {"seats": booking.seats}


with TestClient(app) as client:
    for value in [2, "2", 0]:
        response = client.post("/bookings", json={"seats": value})
        if response.status_code == 200:
            print(response.status_code, response.json())
        else:
            error = response.json()["detail"][0]
            print(response.status_code, error["loc"], error["type"])
print("endpoint calls:", calls)
