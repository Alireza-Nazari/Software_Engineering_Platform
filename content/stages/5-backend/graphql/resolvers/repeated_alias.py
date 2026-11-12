import json
from typing import cast
from graphql import GraphQLObjectType, GraphQLResolveInfo, build_schema, graphql_sync

calls: list[str] = []

def resolve_book(source: object, info: GraphQLResolveInfo) -> dict[str, str]:
    calls.append("Query.book")
    return {"title": "Small Systems", "year": "2021"}

schema = build_schema("""
    type Query { book: Book }
    type Book { title: String!, year: String! }
""")
cast(GraphQLObjectType, schema.get_type("Query")).fields["book"].resolve = resolve_book

def run(query: str) -> None:
    calls.clear()
    result = graphql_sync(schema, query)
    print(json.dumps(result.data, sort_keys=True), len(calls))

run("{ book { title } book { year } }")
run("{ a: book { title } b: book { year } }")
run("{ book { ...Info } book { year } } fragment Info on Book { title }")
