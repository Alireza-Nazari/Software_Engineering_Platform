"""Validation messages for the fragment and subscription rules, via graphql-core."""
from graphql import build_schema, parse, validate

schema = build_schema("""
    type Message { id: ID!, text: String! }
    type Notice { code: String! }
    type Query { latest: Message! }
    type Subscription {
      messageAdded: Message!
      messageRemoved: Message!
    }
""")
documents = {
    "broken": """
        subscription Broken { ...Both }
        fragment Both on Subscription {
          messageAdded { id }
          messageRemoved { id }
        }
    """,
    "fixed": """
        subscription Fixed { messageAdded { ...MessageCard } }
        fragment MessageCard on Message { id text }
    """,
    "unknown spread": "query { latest { ...Missing } }",
    "wrong type": "query { latest { ...N } } fragment N on Notice { code }",
    "cycle": """
        query { latest { ...A } }
        fragment A on Message { id ...B }
        fragment B on Message { text ...A }
    """,
    "unused": "query { latest { id } } fragment Spare on Message { text }",
    "merge conflict": """
        query { latest { id: text ...Card } }
        fragment Card on Message { id }
    """,
    "duplicate name": """
        query { latest { ...C } }
        fragment C on Message { id }
        fragment C on Message { text }
    """,
    "unknown type": "query { latest { ...C } } fragment C on Messge { id }",
    "undeclared variable": """
        query Q { latest { ...C } }
        fragment C on Message { text @include(if: $showText) }
    """,
    "skip on root": "subscription { messageAdded @skip(if: false) { id } }",
}
for label, document in documents.items():
    errors = validate(schema, parse(document))
    print(f"{label}: {[error.message for error in errors]}")
