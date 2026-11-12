import json
from typing import cast
from graphql import GraphQLObjectType, GraphQLResolveInfo, build_schema, graphql_sync

def resolve_title(source: object, info: GraphQLResolveInfo) -> str:
    raise RuntimeError("catalog offline")

schema = build_schema("""
    type Query { book: Book, status: String! }
    type Book { title: String }
""")
cast(GraphQLObjectType, schema.get_type("Book")).fields["title"].resolve = resolve_title
result = graphql_sync(
    schema,
    "{ shelf: book { title } status }",
    root_value={"book": {}, "status": "ready"},
)
print(json.dumps(result.data, sort_keys=True))
print([(error.path, error.message) for error in result.errors or []])
