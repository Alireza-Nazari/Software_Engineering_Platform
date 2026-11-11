from fastapi import FastAPI, Response
from fastapi.testclient import TestClient
from pydantic import BaseModel

app = FastAPI()
cart: dict[str, int] = {}
orders: dict[int, dict[str, int]] = {}


class Item(BaseModel):
    quantity: int


@app.put("/cart/items/{name}")
def put_item(name: str, item: Item) -> Response:
    created = name not in cart
    cart[name] = item.quantity  # assignment, not +=
    return Response(status_code=201 if created else 204)


@app.api_route("/cart/items/{name}", methods=["GET", "HEAD"])
def read_item(name: str, response: Response) -> dict[str, int]:
    if name not in cart:
        response.status_code = 404
        return {}
    return {"quantity": cart[name]}


@app.options("/cart/items/{name}", status_code=204)
def item_options(response: Response) -> None:
    response.headers["Allow"] = "GET, HEAD, PUT, OPTIONS"


@app.post("/orders", status_code=201)
def create_order() -> dict[str, int]:
    order_id = len(orders) + 1  # new identifier on every call
    orders[order_id] = dict(cart)
    return {"id": order_id}


def main() -> None:
    client = TestClient(app)
    body = {"quantity": 3}
    first = client.put("/cart/items/notebook", json=body)
    second = client.put("/cart/items/notebook", json=body)
    print("PUT statuses:", first.status_code, second.status_code)
    print("cart state:", cart)

    one = client.post("/orders")
    two = client.post("/orders")
    print("POST replies:", one.json(), two.json())
    print("order count:", len(orders))
    assert cart == {"notebook": 3}
    assert len(orders) == 2


if __name__ == "__main__":
    main()
