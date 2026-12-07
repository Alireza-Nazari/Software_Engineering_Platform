"""Two in-memory documents share a session's notification hub."""

from event_aggregator import Event, EventAggregator


class Document:
    def __init__(
        self, document_id: str, events: EventAggregator, *, writable: bool = True
    ) -> None:
        self.document_id = document_id
        self.events = events
        self.writable = writable
        self.text = ""

    def save(self, text: str) -> None:
        if not self.writable:
            raise PermissionError("read-only document")
        self.text = text
        self.events.publish(Event("saved", self.document_id))


class Sidebar:
    def __init__(self, events: EventAggregator) -> None:
        self.updates: list[str] = []
        self._cancel = events.subscribe("saved", self.refresh)

    def refresh(self, event: Event) -> None:
        self.updates.append(event.document_id)

    def close(self) -> None:
        self._cancel()


def main() -> None:
    events = EventAggregator()
    first = Document("notes.txt", events)
    second = Document("plan.txt", events)
    protected = Document("policy.txt", events, writable=False)
    sidebar = Sidebar(events)
    try:
        first.save("meeting notes")
        second.save("next steps")
        try:
            protected.save("unauthorized edit")
        except PermissionError as error:
            print("rejected:", error)
        else:
            raise AssertionError("read-only save succeeded")
        assert protected.text == ""
        Document("private.txt", EventAggregator()).save("other session")
        assert sidebar.updates == ["notes.txt", "plan.txt"]
    finally:
        sidebar.close()
    first.save("revised notes")
    assert sidebar.updates == ["notes.txt", "plan.txt"]
    assert first.text == "revised notes"
    print("sidebar:", sidebar.updates)
    print("document:", first.text)


if __name__ == "__main__":
    main()
