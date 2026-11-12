import asyncio
import json
from dataclasses import dataclass

import strawberry
from strawberry.dataloader import DataLoader
from strawberry.types import Info


@strawberry.type
class Author:
    id: int
    name: str


class Repository:
    def __init__(self) -> None:
        self.calls: list[str] = []
        self.people = {
            ("blue", 7): Author(id=7, name="Mina"),
            ("blue", 9): Author(id=9, name="Omar"),
            ("green", 7): Author(id=7, name="Luz"),
        }

    async def posts(self, tenant: str) -> list[tuple[int, int]]:
        self.calls.append("posts")
        return [(1, 7), (2, 9), (3, 7)] if tenant == "blue" else [(4, 7)]

    async def authors(self, tenant: str, keys: list[int]) -> list[Author | None]:
        self.calls.append(f"authors:{keys}")
        # A bulk backend may return records in any order or omit missing IDs.
        rows = [
            person for (owner, key), person in self.people.items()
            if owner == tenant and key in keys
        ]
        by_id = {person.id: person for person in reversed(rows)}
        return [by_id.get(key) for key in keys]


@dataclass
class Context:
    tenant: str
    repo: Repository
    authors: DataLoader[int, Author | None]


def make_context(tenant: str, repo: Repository) -> Context:
    async def load_authors(keys: list[int]) -> list[Author | None]:
        return await repo.authors(tenant, keys)

    return Context(tenant, repo, DataLoader(load_fn=load_authors))


@strawberry.type
class Post:
    id: int
    author_id: strawberry.Private[int]

    @strawberry.field
    async def author(self, info: Info[Context, None]) -> Author | None:
        return await info.context.authors.load(self.author_id)


@strawberry.type
class Query:
    @strawberry.field
    async def posts(self, info: Info[Context, None]) -> list[Post]:
        rows = await info.context.repo.posts(info.context.tenant)
        return [Post(id=post_id, author_id=author_id) for post_id, author_id in rows]


schema = strawberry.Schema(query=Query)


async def main() -> None:
    repo = Repository()
    query = "{ posts { id author { name } } }"
    for tenant in ["blue", "green"]:
        repo.calls.clear()
        # Treat each execution as a fresh authenticated request.
        result = await schema.execute(query, context_value=make_context(tenant, repo))
        assert result.errors is None, result.errors
        print(tenant, json.dumps(result.data, sort_keys=True))
        print("backend calls:", repo.calls)


if __name__ == "__main__":
    asyncio.run(main())
