from flask import Flask, Response


class ResponseLabel:
    """Deliberately buggy: remembers only the most recently initialized app."""

    def init_app(self, app: Flask) -> None:
        self.label = app.config["SERVICE_LABEL"]  # BUG: shared by every app

        @app.after_request
        def add_label(response: Response) -> Response:
            response.headers["X-Service-Label"] = str(self.label)
            return response


label = ResponseLabel()


def create_app(service_label: str) -> Flask:
    app = Flask(__name__)
    app.config["SERVICE_LABEL"] = service_label
    label.init_app(app)

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


if __name__ == "__main__":
    first = create_app("inventory")
    second = create_app("reports")
    for app in (first, second, first):
        response = app.test_client().get("/health")
        print(response.status_code, response.headers["X-Service-Label"])
