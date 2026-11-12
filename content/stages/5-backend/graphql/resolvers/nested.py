import json
from dataclasses import dataclass
from typing import cast
from graphql import GraphQLObjectType, GraphQLResolveInfo, build_schema, graphql_sync

@dataclass
class Book:
    title: str
    author_id: str

@dataclass
class Author:
    name: str

BOOKS = {"b1": Book("Small Systems", "a2")}
AUTHORS = {"a2": Author("Omar")}
calls: list[str] = []

def resolve_book(source: object, info: GraphQLResolveInfo, id: str) -> Book | None:
    calls.append(f"Query.book id={id}")
    return BOOKS.get(id)

def resolve_author(source: Book, info: GraphQLResolveInfo) -> Author | None:
    calls.append(f"Book.author author_id={source.author_id}")
    return AUTHORS.get(source.author_id)

schema = build_schema("""
    type Query { book(id: ID!): Book }
    type Book { title: String!, author: Author }
    type Author { name: String! }
""")
cast(GraphQLObjectType, schema.get_type("Query")).fields["book"].resolve = resolve_book
cast(GraphQLObjectType, schema.get_type("Book")).fields["author"].resolve = resolve_author
result = graphql_sync(
    schema,
    'query Read($id: ID!) { book(id: $id) { title author { name } } }',
    variable_values={"id": "b1"},
)
print(json.dumps(result.formatted, sort_keys=True))
print(calls)

calls.clear()
invalid = graphql_sync(schema, '{ book(id: "b1") { unknown } }')
print("invalid:", invalid.data, bool(invalid.errors), calls)
