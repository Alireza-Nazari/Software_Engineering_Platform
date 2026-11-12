"""Two ways to feed the blue room: polling a query, or a queue-backed subscription."""
import asyncio
import json
from collections.abc import AsyncGenerator
from contextlib import aclosing
from inspect import isawaitable

from graphql import (
    ExecutionResult, GraphQLResolveInfo, build_schema, graphql_sync, parse,
    subscribe,
)

schema = build_schema("""
    type Message { id: ID!, text: String! }
    type Query { latestInRoom(room: ID!): Message }
    type Subscription { messageAdded(room: ID!): Message! }
""")
events = [
    {"room": "blue", "id": "m1", "text": "Hello"},
    {"room": "red", "id": "m2", "text": "Private"},
    {"room": "blue", "id": "m3", "text": "Ready"},
]
FRAGMENT = "fragment MessageCard on Message { id text }"


def poll() -> None:
    """After each fixture event, run the whole query again."""
    stored: list[dict[str, str]] = []
    executions = 0
    for event in events:
        stored.append(event)

        def latest(
            _root: object, _info: GraphQLResolveInfo[None], room: str,
        ) -> dict[str, str] | None:
            mine = [e for e in stored if e["room"] == room]
            return mine[-1] if mine else None

        assert schema.query_type is not None
        schema.query_type.fields["latestInRoom"].resolve = latest
        result = graphql_sync(
            schema,
            'query { latestInRoom(room: "blue") { ...MessageCard } }' + FRAGMENT,
        )
        executions += 1
        print("poll", json.dumps(result.formatted, sort_keys=True))
    print("polling executions:", executions)


async def queued() -> None:
    """A publisher puts events on an asyncio.Queue; the source reads the queue."""
    queue: asyncio.Queue[dict[str, str] | None] = asyncio.Queue()

    async def source_gen(room: str) -> AsyncGenerator[dict[str, dict[str, str]], None]:
        while (event := await queue.get()) is not None:
            if event["room"] == room:
                yield {"messageAdded": event}

    def source(
        _root: object, _info: GraphQLResolveInfo[None], room: str,
    ) -> AsyncGenerator[dict[str, dict[str, str]], None]:
        return source_gen(room)

    assert schema.subscription_type is not None
    schema.subscription_type.fields["messageAdded"].subscribe = source
    for event in [*events, None]:  # None ends the stream
        queue.put_nowait(event)
    stream = subscribe(
        schema,
        parse("subscription ($r: ID!) { messageAdded(room: $r) { ...MessageCard } }" + FRAGMENT),
        variable_values={"r": "blue"},
    )
    if isawaitable(stream):
        stream = await stream
    if isinstance(stream, ExecutionResult):
        raise RuntimeError(stream.formatted)
    assert isinstance(stream, AsyncGenerator)
    executions = 0
    async with aclosing(stream):
        async for result in stream:
            executions += 1
            print("push", json.dumps(result.formatted, sort_keys=True))
    print("subscription executions:", executions)


if __name__ == "__main__":
    poll()
    asyncio.run(queued())
