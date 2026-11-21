from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.testclient import TestClient
from starlette.middleware.base import RequestResponseEndpoint

app = FastAPI()


@app.middleware("http")
async def label_service(
    request: Request, call_next: RequestResponseEndpoint
) -> Response:
    response = await call_next(request)
    response.headers["X-Service"] = "library"
    return response


@app.get("/books/{book_id}")
async def read_book(book_id: int) -> dict[str, str]:
    if book_id != 1:
        raise HTTPException(status_code=404, detail="Book not found")
    return {"title": "The Clockmaker"}


if __name__ == "__main__":
    with TestClient(app) as client:
        for path in ("/books/1", "/books/9"):
            response = client.get(path)
            print(response.status_code, response.json(), response.headers["X-Service"])
