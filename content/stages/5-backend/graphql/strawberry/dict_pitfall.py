import logging

import strawberry


@strawberry.type
class Book:
    title: str


@strawberry.type
class Query:
    @strawberry.field
    def book(self) -> Book:
        return {"title": "x"}  # type: ignore[return-value]  # Deliberate: a dict, not a Book.


if __name__ == "__main__":
    logging.getLogger("strawberry.execution").disabled = True
    result = strawberry.Schema(query=Query).execute_sync("{ book { title } }")
    print("data:", result.data)
    assert result.errors is not None
    print("message:", result.errors[0].message)
    print("path:", result.errors[0].path)
