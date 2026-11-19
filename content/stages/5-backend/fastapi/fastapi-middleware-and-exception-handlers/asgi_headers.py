from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send


class ServiceHeader:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_header(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["X-Service"] = "library"
            await send(message)

        await self.app(scope, receive, send_with_header)


api = FastAPI(debug=False)


@api.get("/books/{book_id}")
async def book(book_id: int) -> dict[str, int]:
    if book_id == 0:
        raise HTTPException(404, "Book not found")
    if book_id == 9:
        raise RuntimeError("private-storage-secret")
    return {"book_id": book_id}


# Wrap the entire FastAPI app, including its server-error boundary.
app = ServiceHeader(api)


if __name__ == "__main__":
    with TestClient(app, raise_server_exceptions=False) as client:
        for book_id in (1, 0, 9):
            response = client.get(f"/books/{book_id}")
            print(response.status_code, response.headers["X-Service"])
