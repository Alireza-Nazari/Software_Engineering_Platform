"""Run with CPython 3.13 and graphql-core==3.3.2."""
import json

from graphql import GraphQLError, GraphQLResolveInfo, build_schema, graphql_sync

schema = build_schema("type Query { status: String! nickname: String }")


def nickname(info: GraphQLResolveInfo[None]) -> str:
    raise GraphQLError("Nickname unavailable", extensions={"code": "UNAVAILABLE"})


result = graphql_sync(
    schema,
    "{ status nickname }",
    root_value={"status": "ready", "nickname": nickname},
)
print(json.dumps(result.formatted, sort_keys=True))
