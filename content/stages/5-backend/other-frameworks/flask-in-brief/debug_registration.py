from flask import Blueprint, Flask

reports = Blueprint("reports", __name__)


@reports.get("/daily")
def daily() -> dict[str, int]:
    return {"orders": 3}


def create_app(register: bool) -> Flask:
    app = Flask(__name__, static_folder=None)
    if register:
        app.register_blueprint(reports, url_prefix="/reports")
    return app


if __name__ == "__main__":
    broken = create_app(register=False)  # BUG: routes were never installed.
    print("direct:", daily())
    print("broken:", broken.test_client().get("/reports/daily").status_code)
    print("rules:", sorted(rule.rule for rule in broken.url_map.iter_rules()))
    fixed = create_app(register=True)
    print("rules:", sorted(rule.rule for rule in fixed.url_map.iter_rules()))
    response = fixed.test_client().get("/reports/daily")
    print("fixed:", response.status_code, response.get_json())
