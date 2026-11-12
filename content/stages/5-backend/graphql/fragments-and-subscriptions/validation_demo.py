"""Count subscription root fields after following fragment spreads."""
from graphql import build_schema, parse, validate

schema = build_schema("""
    type Query { health: String! }
    type Message { id: ID!, text: String! }
    type Subscription {
      messageAdded: Message!
      messageRemoved: Message!
    }
""")
broken = """
    subscription Broken { ...Both }
    fragment Both on Subscription {
      messageAdded { id }
      messageRemoved { id }
    }
"""
fixed = """
    subscription Fixed {
      messageAdded { ...MessageCard }
    }
    fragment MessageCard on Message { id text }
"""
for label, document in [("broken", broken), ("fixed", fixed)]:
    errors = validate(schema, parse(document))
    print(label, [error.message for error in errors])
