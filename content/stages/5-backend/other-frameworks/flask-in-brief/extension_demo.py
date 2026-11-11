from flask import Flask, Response, current_app


class ResponseLabel:
    def init_app(self, app: Flask) -> None:
        app.extensions["response_label"] = app.config["SERVICE_LABEL"]

        @app.after_request
        def add_label(response: Response) -> Response:
            response.headers["X-Service-Label"] = str(
                current_app.extensions["response_label"]
            )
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
