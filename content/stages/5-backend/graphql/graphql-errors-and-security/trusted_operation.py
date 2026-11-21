"""A bounded, allowlisted application entry point; no HTTP or login server."""
import json
from dataclasses import dataclass, field

from graphql import GraphQLResolveInfo, build_schema, execute_sync, parse, validate

SCHEMA = build_schema("""
    type Query { notes(first: Int!): [Note!]! }
    type Note { text: String! }
""")
DOCUMENT = parse("query Notes($first: Int!) { notes(first: $first) { text } }")
if validate(SCHEMA, DOCUMENT):
    raise ValueError("The trusted document must match the schema")
# This reviewed document has depth 2 and cost 1 + first.
DEPTH = 2
ROWS = [("mina", "Mina's note"), ("jo", "Jo's private note")]


@dataclass(frozen=True)
class Principal:
    user_id: str


@dataclass
class Context:
    principal: Principal
    calls: list[str] = field(default_factory=list)


def notes(info: GraphQLResolveInfo[Context], first: int) -> list[dict[str, str]]:
    context = info.context
    context.calls.append("notes")
    if context.principal.user_id == "outage":
        raise RuntimeError("database host db.internal is unavailable")
    # Filter by the verified caller before limiting the result.
    return [{"text": text} for owner, text in ROWS
            if owner == context.principal.user_id][:first]


def reject(code: str, message: str) -> dict[str, object]:
    return {"errors": [{"message": message, "extensions": {"code": code}}]}


def handle(document_id: str, first: object, principal: Principal | None,
           audit: list[str]) -> dict[str, object]:
    # The server adapter supplies principal from verified authentication.
    if principal is None:
        return reject("UNAUTHENTICATED", "Sign in required")
    if document_id != "notes-v1":
        return reject("UNKNOWN_OPERATION", "Unknown operation")
    if type(first) is not int or not 1 <= first <= 10:
        return reject("BAD_INPUT", "first must be an integer from 1 to 10")
    if DEPTH > 3 or 1 + first > 8:
        return reject("QUERY_LIMIT", "Query exceeds the work budget")

    context = Context(principal)
    result = execute_sync(SCHEMA, DOCUMENT, root_value={"notes": notes},
                          context_value=context, variable_values={"first": first})
    audit.extend(context.calls)
    body: dict[str, object] = {"data": result.data}
    if result.errors:
        safe_errors: list[dict[str, object]] = []
        for error in result.errors:
            audit.append(type(error.original_error).__name__)
            safe_error: dict[str, object] = {
                "message": "Request could not be completed",
                "path": error.path,
                "extensions": {"code": "INTERNAL"},
            }
            if error.locations:
                safe_error["locations"] = [location.formatted for location in error.locations]
            safe_errors.append(safe_error)
        body["errors"] = safe_errors
    return body


if __name__ == "__main__":
    cases: list[tuple[str, str, object, Principal | None]] = [
        ("ok", "notes-v1", 2, Principal("mina")),
        ("budget", "notes-v1", 8, Principal("mina")),
        ("page", "notes-v1", 11, Principal("mina")),
        ("unknown", "other", 2, Principal("mina")),
        ("anonymous", "notes-v1", 2, None),
        ("outage", "notes-v1", 2, Principal("outage")),
    ]
    for label, document_id, first, principal in cases:
        audit: list[str] = []
        print(label, json.dumps(handle(document_id, first, principal, audit),
                                sort_keys=True), "audit:", audit)
