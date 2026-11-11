from flask import Flask, Response

from blueprint_demo import catalog


def snapshot(label: str, app: Flask) -> None:
    rules = sorted(rule.rule for rule in app.url_map.iter_rules())
    hooks = len(app.after_request_funcs.get(None, []))
    print(f"{label}: rules={rules} views={sorted(app.view_functions)} hooks={hooks}")


def add_label(response: Response) -> Response:
    response.headers["X-Service-Label"] = "inventory"
    return response


app = Flask(__name__, static_folder=None)
snapshot("1 Flask()", app)
app.register_blueprint(catalog, url_prefix="/api")
snapshot("2 register_blueprint", app)
app.after_request(add_label)
snapshot("3 hook installed", app)
response = app.test_client().get("/api/items/7")
snapshot("4 first request", app)
print(response.status_code, response.headers["X-Service-Label"])
