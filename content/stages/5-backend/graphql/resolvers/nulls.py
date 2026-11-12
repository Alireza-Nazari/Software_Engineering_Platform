import json
from graphql import build_schema, graphql_sync

for title_type, book_type in [("String", "Book"), ("String!", "Book"), ("String!", "Book!")]:
    schema = build_schema(
        "type Query { book: " + book_type + ", status: String! } "
        "type Book { title: " + title_type + " }"
    )
    result = graphql_sync(
        schema,
        '{ shelf: book { title } status }',
        root_value={"book": {}, "status": "ready"},
    )
    print(title_type, book_type, json.dumps(result.data, sort_keys=True))
    print("paths:", [error.path for error in result.errors or []])
