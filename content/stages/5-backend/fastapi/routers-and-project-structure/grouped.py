from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException
from fastapi.testclient import TestClient


def require_catalog(x_catalog: Annotated[str | None, Header()] = None) -> None:
    if x_catalog != "public":
        raise HTTPException(status_code=400, detail="Choose the public catalog")


books = APIRouter(
    prefix="/books",
    tags=["books"],
    dependencies=[Depends(require_catalog)],
    responses={400: {"description": "Unsupported catalog"}},
)


@books.get("/featured")
def featured_book() -> dict[str, str]:
    return {"title": "Orbit"}


app = FastAPI()
app.include_router(books, prefix="/api/v1")

with TestClient(app) as client:
    path = "/api/v1/books/featured"
    print(client.get(path).status_code)
    response = client.get(path, headers={"X-Catalog": "public"})
    print(response.status_code, response.json())
    operation = app.openapi()["paths"][path]["get"]
    print(operation["tags"], "400" in operation["responses"])
