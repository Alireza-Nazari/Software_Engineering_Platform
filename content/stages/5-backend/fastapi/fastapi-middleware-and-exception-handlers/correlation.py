import logging
from time import perf_counter
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from starlette.middleware.base import RequestResponseEndpoint

app = FastAPI(debug=False)
logger = logging.getLogger(__name__)


@app.middleware("http")
async def observe(request: Request, call_next: RequestResponseEndpoint) -> Response:
    request.state.request_id = uuid4().hex
    started = perf_counter()
    response = await call_next(request)
    response.headers["X-Request-ID"] = request.state.request_id
    response.headers["X-Response-Ready-Seconds"] = f"{perf_counter() - started:.6f}"
    return response


@app.exception_handler(Exception)
async def unexpected(request: Request, exc: Exception) -> JSONResponse:
    request_id: str = getattr(request.state, "request_id", None) or uuid4().hex
    logger.error("Request failed: %s", request_id, exc_info=exc)
    # The outer error layer creates this response after observe has unwound.
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "internal_error", "request_id": request_id}},
        headers={"X-Request-ID": request_id},
    )


@app.get("/books/{book_id}")
async def read_book(book_id: int) -> dict[str, int]:
    if book_id == 0:
        raise HTTPException(status_code=404, detail="Book not found")
    if book_id == 9:
        raise RuntimeError("private database connection details")
    return {"book_id": book_id}


if __name__ == "__main__":
    with TestClient(app, raise_server_exceptions=False) as client:
        ids: set[str] = set()
        for path in ("/books/1", "/books/0", "/books/9"):
            response = client.get(path)
            request_id = response.headers["X-Request-ID"]
            ids.add(request_id)
            timing = response.headers.get("X-Response-Ready-Seconds")
            print(response.status_code, "id length:", len(request_id), "timed:", timing is not None)
            if timing is not None:
                assert float(timing) >= 0
            if response.status_code == 500:
                print("body matches header:", response.json()["error"]["request_id"] == request_id)
                print("private details leaked:", "database" in response.text)
        print("distinct ids:", len(ids))
