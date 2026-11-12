import json
from graphql import build_schema, graphql_sync

schema = build_schema("""
    type Query { book: Book }
    type Book { title: String! }
""")
result = graphql_sync(
    schema,
    '{ shelf: book { title } }',
    root_value={"book": {"title": "Small Systems", "author_id": "a2"}},
)
print(json.dumps(result.formatted, sort_keys=True))
