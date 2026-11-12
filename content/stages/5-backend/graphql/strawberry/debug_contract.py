import logging

import strawberry


@strawberry.type
class BrokenQuery:
    @strawberry.field
    def subtitle(self) -> str:
        return None  # type: ignore[return-value]  # Deliberate contract violation.


@strawberry.type
class FixedQuery:
    @strawberry.field
    def subtitle(self) -> str | None:
        return None


if __name__ == "__main__":
    # Suppress duplicate server logging only in this deliberate error demonstration.
    logging.getLogger("strawberry.execution").disabled = True
    broken = strawberry.Schema(query=BrokenQuery).execute_sync("{ subtitle }")
    print("broken data:", broken.data)
    assert broken.errors is not None
    print("message:", broken.errors[0].message)
    print("path:", broken.errors[0].path)
    fixed = strawberry.Schema(query=FixedQuery).execute_sync("{ subtitle }")
    print("fixed data:", fixed.data)
    print("fixed errors:", fixed.errors)
