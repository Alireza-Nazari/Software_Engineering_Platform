from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.testclient import TestClient
from pydantic import BaseModel

app = FastAPI()


@dataclass(frozen=True)
class PriceBook:
    unit_cents: int


def get_prices() -> PriceBook:
    return PriceBook(unit_cents=125)


def require_version(x_price_version: Annotated[str, Header()]) -> None:
    if x_price_version != "2026-11":
        raise HTTPException(status_code=409, detail="Refresh the price list")


def quote_total(prices: PriceBook, quantity: int) -> int:
    return prices.unit_cents * quantity


class Quote(BaseModel):
    quantity: int
    total_cents: int


@app.get("/quote", response_model=Quote, dependencies=[Depends(require_version)])
def read_quote(
    prices: Annotated[PriceBook, Depends(get_prices)],
    quantity: Annotated[int, Query(ge=1, le=20)] = 1,
) -> Quote:
    return Quote(quantity=quantity, total_cents=quote_total(prices, quantity))


if __name__ == "__main__":
    print("direct:", quote_total(PriceBook(unit_cents=90), 3))
    with TestClient(app) as client:
        for version in ("old", "2026-11"):
            response = client.get("/quote?quantity=3", headers={"X-Price-Version": version})
            print(response.status_code, response.json())
        print("missing header:", client.get("/quote").status_code)
