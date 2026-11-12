import asyncio
from dataclasses import dataclass

import strawberry
from strawberry.types import Info


@strawberry.type
class Author:
    id: int
    name: str


class Repository:
    def __init__(self) -> None:
        self.calls: list[str] = []
        self.people = {7: Author(id=7, name="Mina"), 9: Author(id=9, name="Omar")}

    async def posts(self) -> list[tuple[int, int]]:
        self.calls.append("posts")
        return [(1, 7), (2, 9), (3, 7)]

    async def author(self, key: int) -> Author | None:
        self.calls.append(f"author:{key}")
        return self.people.get(key)


@dataclass
class Context:
    repo: Repository


@strawberry.type
class Post:
    id: int
    author_id: strawberry.Private[int]

    @strawberry.field
    async def author(self, info: Info[Context, None]) -> Author | None:
        return await info.context.repo.author(self.author_id)


@strawberry.type
class Query:
    @strawberry.field
    async def posts(self, info: Info[Context, None]) -> list[Post]:
        rows = await info.context.repo.posts()
        return [Post(id=post_id, author_id=author_id) for post_id, author_id in rows]


schema = strawberry.Schema(query=Query)


async def main() -> None:
    repo = Repository()
    result = await schema.execute("{ posts { id author { name } } }", context_value=Context(repo))
    assert result.errors is None, result.errors
    print("backend calls:", repo.calls)


if __name__ == "__main__":
    asyncio.run(main())
