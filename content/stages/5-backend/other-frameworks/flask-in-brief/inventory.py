from flask import Blueprint, Flask


def lookup_stock(item_id: int) -> tuple[dict[str, int | str], int]:
    stock = {7: 4, 8: 0}
    if item_id not in stock:
        return {"error": "item not found"}, 404
    return {"item_id": item_id, "quantity": stock[item_id]}, 200


inventory = Blueprint("inventory", __name__)


@inventory.get("/stock/<int:item_id>")
def stock_view(item_id: int) -> tuple[dict[str, int | str], int]:
    return lookup_stock(item_id)


def create_app() -> Flask:
    app = Flask(__name__, static_folder=None)
    app.register_blueprint(inventory, url_prefix="/api")
    return app


if __name__ == "__main__":
    client = create_app().test_client()
    for item_id in (7, 8, 99):
        response = client.get(f"/api/stock/{item_id}")
        print(response.status_code, response.get_json())
