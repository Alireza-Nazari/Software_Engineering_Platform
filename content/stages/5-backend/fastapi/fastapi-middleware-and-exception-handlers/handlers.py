from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from starlette.exceptions import HTTPException as StarletteHTTPException

app = FastAPI()


class BookUnavailable(Exception):
    def __init__(self, book_id: int) -> None:
        self.book_id = book_id
        super().__init__("Book unavailable")


@app.exception_handler(BookUnavailable)
async def unavailable(request: Request, exc: BookUnavailable) -> JSONResponse:
    return JSONResponse(
        status_code=409,
        content={"error": {"code": "book_unavailable", "book_id": exc.book_id}},
    )


@app.exception_handler(StarletteHTTPException)
async def http_error(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": "http_error", "message": exc.detail}},
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def invalid_input(request: Request, exc: RequestValidationError) -> JSONResponse:
    fields = [".".join(str(part) for part in error["loc"]) for error in exc.errors()]
    return JSONResponse(
        status_code=422,
        content={"error": {"code": "invalid_request", "fields": fields}},
    )


@app.get("/books/{book_id}")
async def read_book(book_id: int) -> dict[str, int]:
    if book_id == 0:
        raise BookUnavailable(book_id)
    if book_id == -1:
        raise HTTPException(
            status_code=503,
            detail="Catalog unavailable",
            headers={"Retry-After": "60"},
        )
    return {"book_id": book_id}


if __name__ == "__main__":
    with TestClient(app) as client:
        for path in ("/books/0", "/books/nope", "/missing", "/books/-1"):
            response = client.get(path)
            print(response.status_code, response.json())
        print("Retry-After:", response.headers["Retry-After"])
