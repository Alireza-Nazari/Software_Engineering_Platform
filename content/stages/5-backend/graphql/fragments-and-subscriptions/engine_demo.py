"""Look inside graphql-core: parsed definitions, visited fields, merged selections."""
from typing import Any

from graphql import (
    FieldNode, FragmentDefinitionNode, GraphQLResolveInfo, OperationDefinitionNode,
    build_schema, graphql_sync, parse,
)

schema = build_schema("""
    type Message { id: ID!, text: String! }
    type Query { latest: Message!, pinned: Message! }
""")
source = """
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

document = parse(source)
for definition in document.definitions:
    assert isinstance(definition, (OperationDefinitionNode, FragmentDefinitionNode))
    assert definition.name is not None
    print("definition:", definition.kind, definition.name.value)
operation = document.definitions[0]
assert isinstance(operation, OperationDefinitionNode)
latest = operation.selection_set.selections[0]
assert isinstance(latest, FieldNode) and latest.selection_set is not None
print("inside latest:", [node.kind for node in latest.selection_set.selections])


def trace(source_value: dict[str, Any], info: GraphQLResolveInfo[None], **_args: Any) -> Any:
    print("resolve", ".".join(str(key) for key in info.path.as_list()))
    return source_value[info.field_name]


graphql_sync(schema, source, root_value=root, field_resolver=trace)

merged = graphql_sync(
    schema,
    "query { latest { id ...Card } } fragment Card on Message { id text }",
    root_value=root,
)
print("id twice:", merged.formatted)
