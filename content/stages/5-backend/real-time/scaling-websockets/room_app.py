"""Local teaching server: one Redis subscription per process, bounded peer queues."""

import asyncio
import json
import logging
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress
from dataclasses import dataclass, field
from uuid import uuid4

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from redis.asyncio import Redis
from redis.asyncio.client import PubSub
from redis.asyncio.retry import Retry
from redis.backoff import NoBackoff
from redis.exceptions import RedisError

CHANNEL = "academy:local:room-events:v1"
ROOMS = {"lobby", "garden"}


def parse_event(payload: str) -> dict[str, str] | None:
    """Return a valid event, or None for a malformed publication."""
    try:
        event = json.loads(payload)
    except ValueError:
        return None
    if not isinstance(event, dict):
        return None
    if not all(isinstance(event.get(key), str) for key in ("id", "room", "text")):
        return None
    return {key: event[key] for key in ("id", "room", "text")}


@dataclass(eq=False)
class Peer:
    room: str
    close_code: int = 1013
    queue: asyncio.Queue[str] = field(default_factory=lambda: asyncio.Queue(16))
    stop: asyncio.Event = field(default_factory=asyncio.Event)


class Bridge:
    def __init__(self) -> None:
        self.redis = Redis.from_url(
            os.environ.get("REDIS_URL", "redis://127.0.0.1:6379/0"),
            decode_responses=True,
            protocol=2,
            socket_connect_timeout=2,
            retry=Retry(NoBackoff(), 0),
        )
        self.peers: set[Peer] = set()
        self.healthy = False

    async def listen(self, subscription: PubSub) -> None:
        try:
            async for item in subscription.listen():
                if item["type"] != "message":
                    continue
                payload = str(item["data"])
                event = parse_event(payload)
                if event is None:
                    # One bad publisher must not disable every worker.
                    logging.warning("Skipped malformed room event (%d chars)", len(payload))
                    continue
                for peer in tuple(self.peers):
                    if peer.room == event["room"] and not peer.stop.is_set():
                        try:
                            peer.queue.put_nowait(payload)
                        except asyncio.QueueFull:
                            peer.stop.set()
        except RedisError:
            logging.exception("Room subscription failed; restart this worker")
        finally:
            self.healthy = False
            for peer in self.peers:
                peer.stop.set()
            # redis-py's PubSub would quietly reconnect and resubscribe; close it
            # so a failed worker does not leave an orphaned subscription behind.
            with suppress(Exception):
                await subscription.aclose()  # type: ignore[no-untyped-call]


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    bridge = Bridge()
    app.state.bridge = bridge
    try:
        async with bridge.redis.pubsub() as subscription:
            await subscription.subscribe(CHANNEL)
            # Read Redis's confirmation before accepting application traffic.
            async with asyncio.timeout(5):
                async for item in subscription.listen():
                    if item["type"] == "subscribe" and item["channel"] == CHANNEL:
                        break
            bridge.healthy = True
            listener = asyncio.create_task(bridge.listen(subscription))
            try:
                yield
            finally:
                listener.cancel()
                await asyncio.gather(listener, return_exceptions=True)
    finally:
        await bridge.redis.aclose()


app = FastAPI(lifespan=lifespan)


@app.websocket("/ws/{room}")
async def room_socket(websocket: WebSocket, room: str) -> None:
    bridge: Bridge = websocket.app.state.bridge
    # Closing before accept() would reach the client as an HTTP 403, not a close code.
    await websocket.accept()
    if room not in ROOMS:
        await websocket.close(code=1008)
        return
    if not bridge.healthy:
        await websocket.close(code=1013)
        return
    peer = Peer(room)
    bridge.peers.add(peer)
    tasks: list[asyncio.Task[None]] = []

    async def receive() -> None:
        while True:
            text = await websocket.receive_text()
            if len(text.encode("utf-8")) > 4096:
                peer.close_code = 1009
                peer.stop.set()
                return
            event = {"id": uuid4().hex, "room": room, "text": text}
            # The subscriber is the ONLY path to local delivery.
            await asyncio.wait_for(bridge.redis.publish(CHANNEL, json.dumps(event)), 3)

    async def send() -> None:
        while True:
            payload = await peer.queue.get()
            await asyncio.wait_for(websocket.send_text(payload), 5)

    async def stopped() -> None:
        await peer.stop.wait()

    try:
        # A test client uses this to know it has joined the local room.
        await asyncio.wait_for(websocket.send_json({"ready": room}), 5)
        # Recheck after awaits: the listener could have failed during accept.
        if not bridge.healthy:
            return
        tasks = [asyncio.create_task(fn()) for fn in (receive, send, stopped)]
        done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            task.result()
    except WebSocketDisconnect:
        pass
    except (RedisError, TimeoutError, OSError):
        logging.exception("Room connection interrupted")
    finally:
        bridge.peers.discard(peer)
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        with suppress(RuntimeError, OSError, TimeoutError):
            await asyncio.wait_for(websocket.close(code=peer.close_code), 1)
