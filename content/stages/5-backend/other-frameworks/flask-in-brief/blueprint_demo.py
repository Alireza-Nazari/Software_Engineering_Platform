from flask import Blueprint, Flask, url_for

catalog = Blueprint("catalog", __name__)


@catalog.get("/items/<int:item_id>")
def item(item_id: int) -> dict[str, int]:
    return {"item_id": item_id}


def create_app() -> Flask:
    app = Flask(__name__, static_folder=None)
    app.register_blueprint(catalog, url_prefix="/api")
    return app


if __name__ == "__main__":
    app = create_app()
    with app.test_request_context():
        print(url_for("catalog.item", item_id=7))
    client = app.test_client()
    response = client.get("/api/items/7")
    print(response.status_code, response.get_json())
    print(client.get("/items/7").status_code)
    print(client.get("/api/items/nope").status_code)
    print(client.post("/api/items/7").status_code)
