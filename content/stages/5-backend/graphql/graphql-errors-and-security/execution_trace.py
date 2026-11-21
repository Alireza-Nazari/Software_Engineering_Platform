"""Observe response-name grouping with graphql-core==3.3.2."""
from graphql import GraphQLResolveInfo, build_schema, graphql_sync

calls: list[str] = []


def name(info: GraphQLResolveInfo[None]) -> str:
    calls.append(str(info.path.key))
    return "Mina"


schema = build_schema("type Query { name: String! }")
cases = {
    "repeated": "{ name name }",
    "fragment": "{ name ...Names } fragment Names on Query { name }",
    "aliases": "{ first: name second: name }",
}
for label, query in cases.items():
    calls.clear()
    result = graphql_sync(schema, query, {"name": name})
    assert result.errors is None
    print(label, "calls:", calls, "data:", result.data)
