from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient

books = APIRouter(prefix="/books")


@books.get("/")
def list_books() -> list[str]:
    return ["Orbit"]


app = FastAPI()
app.include_router(books)

with TestClient(app) as client:
    response = client.get("/books/")
    print(response.status_code, response.json())
