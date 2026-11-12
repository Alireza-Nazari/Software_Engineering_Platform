import strawberry


@strawberry.type
class Book:
    id: strawberry.ID
    title: str
    subtitle: str | None = None


@strawberry.type
class Query:
    @strawberry.field
    def book(self, book_id: strawberry.ID) -> Book | None:
        if book_id == "1":
            return Book(id=strawberry.ID("1"), title="Small Systems")
        return None


schema = strawberry.Schema(query=Query)
operation = "query Find($id: ID!) { book(bookId: $id) { title subtitle } }"

if __name__ == "__main__":
    print(schema.as_str())
    for book_id in ["1", "404"]:
        result = schema.execute_sync(operation, variable_values={"id": book_id})
        assert result.errors is None
        print(result.data)
