"""A read-only catalog API and a smoke check that needs no network connection."""

from fastapi import FastAPI

app = FastAPI(title="Workshop catalog")


def catalog_entries() -> list[dict[str, str]]:
    return [{"code": "routing", "title": "Request routing"}]


@app.get("/health", tags=["operations"], summary="Check that the app responds")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/catalog", tags=["catalog"], summary="List available workshops")
def read_catalog() -> list[dict[str, str]]:
    return catalog_entries()


if __name__ == "__main__":
    from fastapi.testclient import TestClient

    with TestClient(app) as client:
        for method, path in [
            ("GET", "/health"),
            ("GET", "/catalog"),
            ("POST", "/catalog"),
            ("GET", "/missing"),
        ]:
            response = client.request(method, path)
            print(method, path, response.status_code, response.json())
        operation = client.get("/openapi.json").json()["paths"]["/catalog"]["get"]
        print("Documentation:", operation["summary"], operation["tags"])
