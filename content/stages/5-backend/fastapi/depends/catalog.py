from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.testclient import TestClient

app = FastAPI()
events: list[str] = []  # A trace for this sequential demonstration only.


@dataclass(frozen=True)
class Catalog:
    name: str
    titles: tuple[str, ...]


def get_catalog_name(x_catalog: Annotated[str, Header()] = "public") -> str:
    events.append("get_catalog_name")
    if x_catalog not in {"public", "children"}:
        raise HTTPException(status_code=404, detail="Unknown catalog")
    return x_catalog


def get_catalog(name: Annotated[str, Depends(get_catalog_name)]) -> Catalog:
    events.append("get_catalog")
    titles = ("Atlas", "Comet") if name == "public" else ("Kite", "Moon")
    return Catalog(name=name, titles=titles)


@app.get("/titles")
def read_titles(catalog: Annotated[Catalog, Depends(get_catalog)]) -> list[str]:
    events.append("read_titles")
    return list(catalog.titles)


if __name__ == "__main__":
    with TestClient(app) as client:
        for name in ("children", "missing"):
            events.clear()
            response = client.get("/titles", headers={"X-Catalog": name})
            print(response.status_code, response.json())
            print(events)
