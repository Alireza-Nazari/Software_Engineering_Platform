from fastapi.testclient import TestClient

from bookshop.catalog import find_title
from bookshop.main import create_app


def main() -> None:
    assert find_title(1) == "Orbit"
    assert find_title(99) is None
    app = create_app()
    with TestClient(app) as client:
        response = client.get("/api/v1/books/1")
        assert response.status_code == 200
        assert response.json() == {"id": 1, "title": "Orbit"}
        print(response.status_code, response.json())
        missing = client.get("/api/v1/books/99")
        assert missing.status_code == 404
        print(missing.status_code, missing.json())
        assert client.get("/books/1").status_code == 404
        assert client.get("/api/v1/books/not-an-int").status_code == 422
        paths = sorted(app.openapi()["paths"])
        assert paths == ["/api/v1/books/{book_id}"]
        print(paths)
    print("project checks passed")


if __name__ == "__main__":
    main()
