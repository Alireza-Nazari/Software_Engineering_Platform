from dataclasses import dataclass

import strawberry
from strawberry.types import Info


def normalize_title(title: str) -> str:
    cleaned = title.strip()
    if not cleaned:
        raise ValueError("Title must not be blank")
    return cleaned


@strawberry.type
class Book:
    id: strawberry.ID
    title: str


@strawberry.input
class NewBook:
    title: str


@strawberry.type
class AddBookResult:
    book: Book | None
    error: str | None


@dataclass
class Context:
    books: list[Book]
    can_edit: bool


def new_context(*, can_edit: bool = False) -> Context:
    return Context(
        books=[Book(id=strawberry.ID("1"), title="Small Systems")],
        can_edit=can_edit,
    )


@strawberry.type
class Query:
    @strawberry.field
    def books(self, info: Info[Context, None]) -> list[Book]:
        return info.context.books


@strawberry.type
class Mutation:
    @strawberry.mutation
    def add_book(self, info: Info[Context, None], data: NewBook) -> AddBookResult:
        if not info.context.can_edit:
            return AddBookResult(book=None, error="Editing is not allowed")
        try:
            title = normalize_title(data.title)
        except ValueError as error:
            return AddBookResult(book=None, error=str(error))
        book = Book(id=strawberry.ID(str(len(info.context.books) + 1)), title=title)
        info.context.books.append(book)
        return AddBookResult(book=book, error=None)


schema = strawberry.Schema(query=Query, mutation=Mutation)
add_operation = """
mutation Add($data: NewBook!) {
  addBook(data: $data) { book { id title } error }
}
"""

if __name__ == "__main__":
    context = new_context(can_edit=True)
    for title in ["  Reliable Jobs  ", "   "]:
        result = schema.execute_sync(
            add_operation,
            variable_values={"data": {"title": title}},
            context_value=context,
        )
        assert result.errors is None
        print(result.data)
    result = schema.execute_sync("{ books { title } }", context_value=context)
    assert result.errors is None
    print(result.data)
