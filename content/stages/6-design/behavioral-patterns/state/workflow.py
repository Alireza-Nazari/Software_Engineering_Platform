from __future__ import annotations

from abc import ABC, abstractmethod


class State(ABC):
    name: str

    def advance(self, document: Document, event: str) -> State:
        raise ValueError(f"{event} not allowed in {self.name}")

    @abstractmethod
    def render(self, text: str) -> str:
        raise NotImplementedError


class Draft(State):
    name = "draft"

    def advance(self, document: Document, event: str) -> State:
        if event == "submit":
            if not document.text.strip():
                raise ValueError("cannot submit blank text")
            return Review()
        return super().advance(document, event)

    def render(self, text: str) -> str:
        return f"[draft] {text}"


class Review(State):
    name = "review"

    def advance(self, document: Document, event: str) -> State:
        if event == "approve":
            return Published()
        if event == "reject":
            return Draft()
        return super().advance(document, event)

    def render(self, text: str) -> str:
        return f"[review] {text}"


class Published(State):
    name = "published"

    def render(self, text: str) -> str:
        return text


class Document:
    def __init__(self, text: str) -> None:
        self._text = text
        self._state: State = Draft()

    @property
    def text(self) -> str:
        return self._text

    @property
    def status(self) -> str:
        return self._state.name

    def apply(self, event: str) -> None:
        next_state = self._state.advance(self, event)
        self._state = next_state

    def render(self) -> str:
        return self._state.render(self._text)


if __name__ == "__main__":
    doc = Document("Release notes")
    alias = doc
    print(doc.status, "|", doc.render())
    for event in ("submit", "approve"):
        doc.apply(event)
        print(doc.status, "|", doc.render())
    print("same document:", doc is alias)
