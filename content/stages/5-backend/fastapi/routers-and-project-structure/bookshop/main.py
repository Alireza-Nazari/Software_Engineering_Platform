from fastapi import FastAPI

from bookshop.routers import books


def create_app() -> FastAPI:
    app = FastAPI(title="Bookshop")
    app.include_router(books.router, prefix="/api/v1")
    return app


app = create_app()
