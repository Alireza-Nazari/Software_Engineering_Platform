from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from starlette.middleware.base import RequestResponseEndpoint


def create_app(broken: bool) -> FastAPI:
    app = FastAPI(debug=False)

    @app.middleware("http")
    async def maintenance(
        request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        if request.headers.get("X-Maintenance") == "on":
            if broken:
                # Deliberate bug: the inner HTTPException handler cannot catch this.
                raise HTTPException(status_code=503, detail="Maintenance")
            return JSONResponse(
                status_code=503,
                content={"detail": "Maintenance"},
                headers={"Retry-After": "60"},
            )
        return await call_next(request)

    @app.get("/ping")
    async def ping() -> dict[str, bool]:
        return {"ok": True}

    return app


if __name__ == "__main__":
    for broken in (True, False):
        with TestClient(create_app(broken), raise_server_exceptions=False) as client:
            response = client.get("/ping", headers={"X-Maintenance": "on"})
            print("broken:", broken, "status:", response.status_code)
            print("retry:", response.headers.get("Retry-After", "absent"))
            print("normal:", client.get("/ping").status_code)
