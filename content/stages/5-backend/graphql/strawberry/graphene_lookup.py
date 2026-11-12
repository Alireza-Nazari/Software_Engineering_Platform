from typing import Any

import graphene  # type: ignore[import-untyped]  # Graphene 3.4.3 ships no typing marker.
from graphql import GraphQLResolveInfo


class Book(graphene.ObjectType):  # type: ignore[misc]  # Untyped library base class.
    id = graphene.ID(required=True)
    title = graphene.String(required=True)
    subtitle = graphene.String()


class Query(graphene.ObjectType):  # type: ignore[misc]  # Untyped library base class.
    book = graphene.Field(Book, book_id=graphene.ID(required=True))

    @staticmethod
    def resolve_book(
        root: Any, info: GraphQLResolveInfo, book_id: str
    ) -> Book | None:
        if book_id == "1":
            return Book(id="1", title="Small Systems", subtitle=None)
        return None


schema = graphene.Schema(query=Query)
operation = "query Find($id: ID!) { book(bookId: $id) { title subtitle } }"

if __name__ == "__main__":
    print(schema)
    for book_id in ["1", "404"]:
        result = schema.execute(operation, variable_values={"id": book_id})
        assert result.errors is None
        print(result.data)
