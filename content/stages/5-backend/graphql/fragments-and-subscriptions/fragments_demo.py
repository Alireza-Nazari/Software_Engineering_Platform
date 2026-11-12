"""Run with Python 3.13 and graphql-core 3.3.2."""
import json

from graphql import build_schema, graphql_sync

schema = build_schema("""
    type Message { id: ID!, text: String! }
    type Query { latest: Message!, pinned: Message! }
""")
document = """
    query Cards {
      latest { ...MessageCard }
      pinned { ...MessageCard }
    }
    fragment MessageCard on Message { id text }
"""
root = {
    "latest": {"id": "m2", "text": "Ready"},
    "pinned": {"id": "m1", "text": "Welcome"},
}
result = graphql_sync(schema, document, root_value=root)
assert result.errors is None, result.errors
print(json.dumps(result.formatted, sort_keys=True))
