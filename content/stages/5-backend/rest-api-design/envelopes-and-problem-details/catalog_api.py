"""FastAPI 0.162.3 default errors versus Problem Details; Python 3.13."""

import json

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

PROBLEM = "application/problem+json"
CATALOG: dict[int, dict[str, int | str]] = {7: {"id": 7, "name": "Mug"}}


class Order(BaseModel):
    quantity: int = Field(ge=1)


class ProductNotFound(Exception):
    def __init__(self, product_id: int) -> None:
        self.product_id = product_id


# Default FastAPI behavior: no custom handlers on this app.
default_app = FastAPI()


@default_app.get("/products/{product_id}")
def default_get(product_id: int) -> dict[str, int | str]:
    if product_id not in CATALOG:
        raise HTTPException(status_code=404)
    return CATALOG[product_id]


@default_app.post("/orders")
def default_order(order: Order) -> dict[str, int]:
    return {"quantity": order.quantity}


# Same routes, with handlers that emit RFC 9457 Problem Details.
app = FastAPI()


@app.exception_handler(ProductNotFound)
def product_not_found(request: Request, exc: ProductNotFound) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        media_type=PROBLEM,
        content={
            "type": "about:blank",
            "title": "Not Found",
            "status": 404,
            "detail": f"No product exists with id {exc.product_id}.",
            "instance": request.url.path,
        },
    )


@app.exception_handler(RequestValidationError)
def invalid_request(request: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0]  # RFC 9457: report the most relevant problem
    pointer = "#/" + "/".join(str(part) for part in first["loc"][1:])
    return JSONResponse(
        status_code=422,
        media_type=PROBLEM,
        content={
            "type": "https://api.example.com/problems/invalid-quantity",
            "title": "Invalid quantity",
            "status": 422,
            "detail": "The request body failed validation.",
            "errors": [{"detail": first["msg"], "pointer": pointer}],
        },
    )


@app.get("/products/{product_id}")
def get_product(product_id: int) -> dict[str, dict[str, int | str]]:
    if product_id not in CATALOG:
        raise ProductNotFound(product_id)
    return {"data": CATALOG[product_id]}


@app.post("/orders")
def create_order(order: Order) -> dict[str, int]:
    return {"quantity": order.quantity}


def show(client: TestClient, path: str, payload: dict[str, int] | None = None) -> None:
    response = client.post(path, json=payload) if payload else client.get(path)
    print(response.status_code, response.headers["content-type"])
    print(json.dumps(response.json(), separators=(",", ":")))


if __name__ == "__main__":
    for name, target in (("default", default_app), ("problem", app)):
        client = TestClient(target)
        print(f"--- {name} app")
        show(client, "/products/9")
        show(client, "/orders", {"quantity": 0})
