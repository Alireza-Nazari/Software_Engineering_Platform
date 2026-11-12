import json
import warnings
from typing import cast
from graphql import GraphQLObjectType, GraphQLResolveInfo, build_schema, graphql_sync

async def resolve_label(source: object, info: GraphQLResolveInfo) -> str:
    return "ONE"

schema = build_schema("type Query { label: String }")
cast(GraphQLObjectType, schema.get_type("Query")).fields["label"].resolve = resolve_label
with warnings.catch_warnings():
    warnings.simplefilter("ignore")
    result = graphql_sync(schema, "{ label }")
print(json.dumps(result.data, sort_keys=True))
print([error.message.split(":")[0] for error in result.errors or []])
