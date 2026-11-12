import asyncio

import httpx
from starlette.requests import Request
from starlette.responses import Response
from starlette.websockets import WebSocket
from strawberry.asgi import GraphQL

from catalog import Context, new_context, schema


class CatalogAPI(GraphQL[Context, None]):
    async def get_context(
        self, request: Request | WebSocket, response: Response | WebSocket
    ) -> Context:
        # This public demo grants no caller permission to write.
        return new_context()


app = CatalogAPI(schema, graphql_ide=None, allow_queries_via_get=False)


async def main() -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post("/", json={"query": "{ books { id title } }"})
        print(response.status_code)
        print(response.json())


if __name__ == "__main__":
    asyncio.run(main())
