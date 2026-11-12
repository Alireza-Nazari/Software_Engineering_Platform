import asyncio
import json
from typing import cast
from graphql import GraphQLObjectType, GraphQLResolveInfo, build_schema, graphql

async def resolve_label(source: object, info: GraphQLResolveInfo, text: str) -> str:
    await asyncio.sleep(0)
    return text.upper()

async def main() -> None:
    schema = build_schema("type Query { label(text: String!): String! }")
    query = cast(GraphQLObjectType, schema.get_type("Query"))
    query.fields["label"].resolve = resolve_label
    result = await graphql(
        schema,
        '{ first: label(text: "one") second: label(text: "two") }',
    )
    print(json.dumps(result.formatted, sort_keys=True))

asyncio.run(main())
