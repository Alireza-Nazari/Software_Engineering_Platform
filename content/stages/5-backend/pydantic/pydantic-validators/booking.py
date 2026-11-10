from datetime import date
from typing import Self

from pydantic import BaseModel, ValidationError, field_validator, model_validator


class Booking(BaseModel):
    room: str
    arrival: date
    departure: date

    @field_validator("room", mode="after")
    @classmethod
    def clean_room(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("room must not be blank")
        return cleaned

    @model_validator(mode="after")
    def check_stay(self) -> Self:
        if self.departure <= self.arrival:
            raise ValueError("departure must follow arrival")
        return self


booking = Booking.model_validate({
    "room": "  Cedar  ",
    "arrival": "2026-12-03",
    "departure": "2026-12-05",
})
print(booking.room, (booking.departure - booking.arrival).days)

try:
    Booking.model_validate({
        "room": "Cedar",
        "arrival": "2026-12-05",
        "departure": "2026-12-03",
    })
except ValidationError as exc:
    error = exc.errors()[0]
    print(error["loc"], error["msg"])
