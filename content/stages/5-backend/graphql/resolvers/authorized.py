import json
from dataclasses import dataclass
from typing import cast
from graphql import GraphQLObjectType, GraphQLResolveInfo, build_schema, graphql_sync

@dataclass(frozen=True)
class Note:
    owner_id: str
    text: str

@dataclass
class Notes:
    records: dict[str, Note]

    def visible_note(self, note_id: str, viewer_id: str) -> Note | None:
        note = self.records.get(note_id)
        if note is None or note.owner_id != viewer_id:
            return None
        return note

@dataclass(frozen=True)
class Context:
    viewer_id: str
    notes: Notes

def resolve_note(source: object, info: GraphQLResolveInfo, id: str) -> Note | None:
    context = cast(Context, info.context)
    return context.notes.visible_note(id, context.viewer_id)

schema = build_schema("""
    type Query { note(id: ID!): Note }
    type Note { text: String! }
""")
cast(GraphQLObjectType, schema.get_type("Query")).fields["note"].resolve = resolve_note
notes = Notes({"n1": Note("u1", "Revisit chapter two")})
for viewer_id in ["u1", "u2"]:
    result = graphql_sync(
        schema,
        '{ note(id: "n1") { text } }',
        context_value=Context(viewer_id, notes),
    )
    print(viewer_id, json.dumps(result.formatted, sort_keys=True))
