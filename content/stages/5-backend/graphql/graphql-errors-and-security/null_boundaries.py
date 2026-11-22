"""Compare nullable boundaries with a real executor, without HTTP."""
from graphql import GraphQLError, GraphQLResolveInfo, build_schema, graphql_sync

calls: list[str] = []


def email(info: GraphQLResolveInfo[None]) -> str:
    calls.append("email")
    raise GraphQLError("Email unavailable")


for email_type, viewer_type in [("String", "User"), ("String!", "User"),
                                 ("String!", "User!")]:
    schema = build_schema(
        f"type Query {{ status: String! viewer: {viewer_type} }} "
        f"type User {{ name: String! email: {email_type} }}"
    )
    root = {"status": "ready", "viewer": {"name": "Mina", "email": email}}
    result = graphql_sync(schema, "{ status viewer { name contact: email } }", root)
    assert result.errors
    print(email_type, viewer_type, result.data, result.errors[0].path)

calls.clear()
invalid = graphql_sync(schema, "{ viewer { missing email } }", root)
assert invalid.errors
print("invalid:", "calls =", len(calls), "path =", invalid.errors[0].path)
