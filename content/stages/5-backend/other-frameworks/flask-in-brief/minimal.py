from flask import Flask

app = Flask(__name__)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


if __name__ == "__main__":
    response = app.test_client().get("/health")
    print(response.status_code, response.mimetype, response.get_json())
