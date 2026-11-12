"""Execute two connection queries locally with graphql-core 3.3.2."""

import json

from graphql import GraphQLResolveInfo, build_schema, graphql_sync

from connection import Connection, connection

schema = build_schema("""
type Issue { id: ID! }
type IssueEdge { node: Issue!, cursor: String! }
type IssueConnection { edges: [IssueEdge!]!, pageInfo: PageInfo! }
type PageInfo {
  startCursor: String
  endCursor: String
  hasNextPage: Boolean!
  hasPreviousPage: Boolean!
}
type Query { issues(first: Int!, after: String): IssueConnection! }
""")


def resolve_issues(
    source: object,
    info: GraphQLResolveInfo[None],
    first: int,
    after: str | None = None,
) -> Connection:
    return connection([10, 20, 30, 40], first, after)


assert schema.query_type is not None
schema.query_type.fields["issues"].resolve = resolve_issues

query = """
query IssuePage($size: Int!, $after: String) {
  issues(first: $size, after: $after) {
    edges { node { id } cursor }
    pageInfo { startCursor endCursor hasNextPage hasPreviousPage }
  }
}
"""


def main() -> None:
    result = graphql_sync(schema, query, variable_values={"size": 2, "after": None})
    assert result.errors is None, result.errors
    assert result.data is not None
    print(json.dumps(result.formatted, indent=2))

    after = result.data["issues"]["pageInfo"]["endCursor"]
    result = graphql_sync(schema, query, variable_values={"size": 2, "after": after})
    assert result.errors is None, result.errors
    assert result.data is not None
    print("next IDs:", [edge["node"]["id"] for edge in result.data["issues"]["edges"]])
    print("hasNextPage:", result.data["issues"]["pageInfo"]["hasNextPage"])


if __name__ == "__main__":
    main()
