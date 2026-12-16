from collections import deque
from dataclasses import dataclass

@dataclass(frozen=True)
class Event:
    event_id: str
    order_id: str

class Topic:
    def __init__(self) -> None:
        self.subscriptions: dict[str, deque[Event]] = {}

    def subscribe(self, name: str) -> deque[Event]:
        if name in self.subscriptions:
            raise ValueError("subscription already exists")
        queue: deque[Event] = deque()
        self.subscriptions[name] = queue
        return queue

    def publish(self, event: Event) -> None:
        for queue in self.subscriptions.values():
            queue.append(event)

shared = deque([Event("event-900", "order-73")])
print("shared email:", shared.popleft().order_id)
print("shared audit backlog:", len(shared))

topic = Topic()
email = topic.subscribe("email")
audit = topic.subscribe("audit")
topic.publish(Event("event-900", "order-73"))
print("email:", email.popleft().order_id)
print("audit still queued:", len(audit))
print("audit:", audit.popleft().order_id)
late = topic.subscribe("late-reader")
print("late reader backlog:", len(late))
