from fastapi import FastAPI, Request, Response
from fastapi.testclient import TestClient
from starlette.middleware.base import RequestResponseEndpoint

app = FastAPI()


@app.middleware("http")
async def label(request: Request, call_next: RequestResponseEndpoint) -> Response:
    response = await call_next(request)
    response.headers["X-Service"] = "library"
    return response


if __name__ == "__main__":
    # Entering TestClient builds the stack, including lifespan handling.
    with TestClient(app):
        layer: object = app.middleware_stack
        while layer is not app.router:
            print(type(layer).__name__)
            layer = getattr(layer, "app")
        print(type(layer).__name__)
