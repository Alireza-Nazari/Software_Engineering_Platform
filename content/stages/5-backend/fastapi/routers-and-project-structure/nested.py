from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient

books = APIRouter(prefix="/books")


@books.get("/featured")
def featured_book() -> dict[str, str]:
    return {"title": "Orbit"}


api = APIRouter(prefix="/api")
api.include_router(books, prefix="/v1")
app = FastAPI()
app.include_router(api)

print(sorted(app.openapi()["paths"]))
with TestClient(app) as client:
    print(client.get("/api/v1/books/featured").json())
