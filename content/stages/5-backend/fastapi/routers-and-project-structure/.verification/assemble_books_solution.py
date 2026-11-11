from fastapi import APIRouter, FastAPI

def create_app() -> FastAPI:
    books = APIRouter(prefix="/books")

    @books.get("/{book_id}")
    def read_book(book_id: int) -> dict[str, int]:
        return {"id": book_id}

    app = FastAPI()
    app.include_router(books, prefix="/api/v1")
    return app

from fastapi.testclient import TestClient

def test_book_response() -> None:
    with TestClient(create_app()) as client:
        for book_id in (1, 42):
            response = client.get(f"/api/v1/books/{book_id}")
            assert response.status_code == 200
            assert response.json() == {"id": book_id}

def test_public_contract() -> None:
    app = create_app()
    assert sorted(app.openapi()["paths"]) == ["/api/v1/books/{book_id}"]
    with TestClient(app) as client:
        assert client.get("/books/1").status_code == 404
        assert client.get("/api/v1/books/no").status_code == 422

def test_fresh_applications() -> None:
    assert create_app() is not create_app()
