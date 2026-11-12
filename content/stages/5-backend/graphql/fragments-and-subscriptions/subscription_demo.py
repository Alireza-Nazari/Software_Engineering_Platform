"""A finite source stream: no sockets, timers, or background service."""
import asyncio
import json
from collections.abc import AsyncGenerator
from contextlib import aclosing
from inspect import isawaitable

from graphql import (
    ExecutionResult, GraphQLError, GraphQLResolveInfo,
    build_schema, parse, subscribe, validate,
)

schema = build_schema("""
    type Query { health: String! }
    type Message { id: ID!, text: String! }
    type Subscription { messageAdded(room: ID!): Message! }
""")
document = parse("""
    subscription RoomFeed($room: ID!) {
      messageAdded(room: $room) { ...MessageCard }
    }
    fragment MessageCard on Message { id text }
""")
events = [
    {"room": "blue", "id": "m1", "text": "Hello"},
    {"room": "red", "id": "m2", "text": "Private"},
    {"room": "blue", "id": "m3", "text": "Ready"},
]


async def matching_events(
    room: str,
) -> AsyncGenerator[dict[str, dict[str, str]], None]:
    try:
        for event in events:
            if event["room"] == room:
                yield {"messageAdded": event}
    finally:
        print("source closed")


def source(
    _root: object, info: GraphQLResolveInfo[dict[str, set[str]]], room: str,
) -> AsyncGenerator[dict[str, dict[str, str]], None]:
    if room not in info.context["allowed_rooms"]:
        raise GraphQLError("Room access denied")
    return matching_events(room)


assert schema.subscription_type is not None
schema.subscription_type.fields["messageAdded"].subscribe = source


async def main() -> None:
    errors = validate(schema, document)
    assert not errors, errors
    stream = subscribe(
        schema, document, variable_values={"room": "blue"},
        context_value={"allowed_rooms": {"blue"}},
    )
    if isawaitable(stream):
        stream = await stream
    if isinstance(stream, ExecutionResult):
        raise RuntimeError(stream.formatted)
    # This version returns an async generator that supports explicit closure.
    assert isinstance(stream, AsyncGenerator)
    async with aclosing(stream):
        async for result in stream:
            assert result.errors is None, result.errors
            print(json.dumps(result.formatted, sort_keys=True))


if __name__ == "__main__":
    asyncio.run(main())
