"""Type conditions and operation variables, without a network server."""
import json

from graphql import build_schema, graphql_sync

schema = build_schema("""
    interface Entry { id: ID! }
    type Message implements Entry { id: ID!, text: String! }
    type Notice implements Entry { id: ID!, code: String! }
    type Query { feed: [Entry!]! }
""")
document = """
    query Feed($showText: Boolean!) {
      feed {
        __typename
        ...EntryKey
        ... on Message { text @include(if: $showText) }
        ... on Notice { code }
      }
    }
    fragment EntryKey on Entry { id }
"""
root = {"feed": [
    {"__typename": "Message", "id": "m1", "text": "Hello"},
    {"__typename": "Notice", "id": "n1", "code": "LOCKED"},
]}
result = graphql_sync(
    schema, document, root_value=root,
    variable_values={"showText": False},
)
assert result.errors is None, result.errors
print(json.dumps(result.formatted, sort_keys=True))
