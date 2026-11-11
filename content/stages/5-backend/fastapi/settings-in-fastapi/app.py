"""A FastAPI app that validates settings before accepting requests."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI
from pydantic import BaseModel

from config import Settings, get_settings


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    get_settings()  # Validate and warm the cache before serving requests.
    yield


app = FastAPI(lifespan=lifespan)


class PublicInfo(BaseModel):
    service_name: str
    page_size: int


@app.get("/info", response_model=PublicInfo)
def info(settings: Annotated[Settings, Depends(get_settings)]) -> PublicInfo:
    return PublicInfo(
        service_name=settings.service_name, page_size=settings.page_size,
    )
