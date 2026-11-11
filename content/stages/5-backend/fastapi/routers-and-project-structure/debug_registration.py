from fastapi import APIRouter, FastAPI
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

books = APIRouter(prefix="/books")
broken = FastAPI()
broken.include_router(books)  # BUG: the router has no routes yet.


@books.get("/featured")
def featured_book() -> dict[str, str]:
    return {"title": "Orbit"}


print("router:", [r.path for r in books.routes if isinstance(r, APIRoute)])
print("broken:", [r.path for r in broken.routes if isinstance(r, APIRoute)])
with TestClient(broken) as client:
    print("before:", client.get("/books/featured").status_code)

fixed = FastAPI()
fixed.include_router(books)
with TestClient(fixed) as client:
    print("after:", client.get("/books/featured").status_code)
