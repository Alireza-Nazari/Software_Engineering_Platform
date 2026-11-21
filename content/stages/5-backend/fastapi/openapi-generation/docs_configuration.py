from fastapi import FastAPI
from fastapi.testclient import TestClient

def make_app(*, openapi_url: str | None) -> FastAPI:
    app = FastAPI(openapi_url=openapi_url, docs_url=None, redoc_url="/reference")

    @app.get("/ping", operation_id="ping")
    def ping() -> dict[str, str]:
        return {"message": "pong"}

    return app

for schema_url in ("/schema.json", None):
    app = make_app(openapi_url=schema_url)
    with TestClient(app) as client:
        codes = [client.get(path).status_code for path in
                 ("/docs", "/reference", "/schema.json", "/ping")]
    print(schema_url, codes)
    print("Python can still generate:", "/ping" in app.openapi()["paths"])
