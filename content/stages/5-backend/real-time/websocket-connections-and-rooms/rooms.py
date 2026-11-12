"""One event loop, one process; no sockets or persistence in this registry."""

import asyncio
from dataclasses import dataclass, field


@dataclass(eq=False)
class Peer:
    user: str
    allowed: frozenset[str]
    outbox: asyncio.Queue[str]
    rooms: set[str] = field(default_factory=set)
    stopped: asyncio.Event = field(default_factory=asyncio.Event)


class Hub:
    def __init__(self, capacity: int = 8) -> None:
        if capacity < 1:
            raise ValueError("capacity must be positive")
        self.capacity = capacity
        self.peers: set[Peer] = set()
        self.rooms: dict[str, set[Peer]] = {}

    def connect(self, user: str, allowed: frozenset[str]) -> Peer:
        peer = Peer(user, allowed, asyncio.Queue(maxsize=self.capacity))
        self.peers.add(peer)
        return peer

    def join(self, peer: Peer, room: str) -> None:
        if peer not in self.peers or room not in peer.allowed:
            raise PermissionError("room denied")
        self.rooms.setdefault(room, set()).add(peer)
        peer.rooms.add(room)

    def leave(self, peer: Peer, room: str) -> None:
        members = self.rooms.get(room)
        if members is not None:
            members.discard(peer)
            if not members:
                del self.rooms[room]
        peer.rooms.discard(room)

    def disconnect(self, peer: Peer) -> None:
        for room in tuple(peer.rooms):
            self.leave(peer, room)
        self.peers.discard(peer)
        peer.stopped.set()

    def publish(self, sender: Peer, room: str, text: str) -> None:
        if sender not in self.peers or room not in sender.rooms:
            raise PermissionError("join before publishing")
        if room not in sender.allowed:
            raise PermissionError("room denied")
        message = f"{sender.user}: {text}"
        for peer in tuple(self.rooms.get(room, set())):
            try:
                peer.outbox.put_nowait(message)
            except asyncio.QueueFull:
                # Remove routing state now; the endpoint owns socket shutdown.
                self.disconnect(peer)


if __name__ == "__main__":
    hub = Hub(capacity=2)
    alice = hub.connect("alice", frozenset({"blue"}))
    bob = hub.connect("bob", frozenset({"blue", "green"}))
    hub.join(alice, "blue")
    hub.join(bob, "blue")
    hub.join(bob, "blue")
    hub.join(bob, "green")
    hub.publish(alice, "blue", "hello")
    print(alice.outbox.get_nowait())
    print(bob.outbox.get_nowait())
    hub.disconnect(bob)
    hub.disconnect(bob)
    print("blue members:", len(hub.rooms["blue"]))
    print("green exists:", "green" in hub.rooms)
