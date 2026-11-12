"""Deterministic overflow experiment: no timing assumptions or sockets."""

from rooms import Hub

hub = Hub(capacity=2)
fast = hub.connect("fast", frozenset({"blue"}))
slow = hub.connect("slow", frozenset({"blue"}))
hub.join(fast, "blue")
hub.join(slow, "blue")

for number in range(1, 4):
    hub.publish(fast, "blue", str(number))
    print("fast received:", fast.outbox.get_nowait())

print("slow queued:", slow.outbox.qsize())
print("slow active:", slow in hub.peers)
print("stop requested:", slow.stopped.is_set())
