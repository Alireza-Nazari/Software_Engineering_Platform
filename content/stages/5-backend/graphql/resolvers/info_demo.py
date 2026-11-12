from typing import cast
from graphql import GraphQLObjectType, GraphQLResolveInfo, build_schema, graphql_sync

def resolve_book(source: object, info: GraphQLResolveInfo) -> list[dict[str, str]]:
    print("Query.book field_name:", info.field_name, "path:", info.path.as_list())
    return [{"title": "Small Systems"}, {"title": "Quiet Servers"}]

def resolve_title(source: dict[str, str], info: GraphQLResolveInfo) -> str:
    print("Book.title field_name:", info.field_name, "path:", info.path.as_list())
    return source["title"]

schema = build_schema("""
    type Query { book: [Book!]! }
    type Book { title: String! }
""")
cast(GraphQLObjectType, schema.get_type("Query")).fields["book"].resolve = resolve_book
cast(GraphQLObjectType, schema.get_type("Book")).fields["title"].resolve = resolve_title
graphql_sync(schema, "{ shelf: book { name: title } }")
