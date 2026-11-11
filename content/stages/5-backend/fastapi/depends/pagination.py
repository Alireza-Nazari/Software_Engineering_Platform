from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, FastAPI, Query
from fastapi.testclient import TestClient

app = FastAPI()


@dataclass(frozen=True)
class Page:
    skip: int
    limit: int


def get_page(
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=5)] = 2,
) -> Page:
    return Page(skip=skip, limit=limit)


PageDep = Annotated[Page, Depends(get_page)]


@app.get("/books")
def read_books(page: PageDep) -> list[str]:
    books = ["Atlas", "Birch", "Comet", "Delta"]
    return books[page.skip : page.skip + page.limit]


@app.get("/authors")
def read_authors(page: PageDep) -> list[str]:
    authors = ["Ari", "Bea", "Cam", "Dee"]
    return authors[page.skip : page.skip + page.limit]


if __name__ == "__main__":
    with TestClient(app) as client:
        print(client.get("/books?skip=1&limit=2").json())
        print(client.get("/authors?skip=1&limit=2").json())
        print(client.get("/authors?limit=6").status_code)
        parameters = client.get("/openapi.json").json()["paths"]["/books"]["get"]["parameters"]
        print([(p["name"], p["in"]) for p in parameters])
