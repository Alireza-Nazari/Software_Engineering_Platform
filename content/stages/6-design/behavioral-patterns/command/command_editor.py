"""A single-owner editor with reversible commands; run with Python 3.13+."""

from abc import ABC, abstractmethod


class Command(ABC):
    """Rejected operations must leave receiver state unchanged for this history."""

    @abstractmethod
    def execute(self) -> None:
        raise NotImplementedError

    @abstractmethod
    def undo(self) -> None:
        raise NotImplementedError


class Document:
    def __init__(self, title: str) -> None:
        self.rename(title)

    def rename(self, title: str) -> None:
        if not title.strip():
            raise ValueError("title must not be blank")
        self.title = title


class Rename(Command):
    def __init__(self, document: Document, title: str) -> None:
        self._document = document
        self._title = title
        self._before: str | None = None
        self._applied = False

    def execute(self) -> None:
        if self._applied:
            raise RuntimeError("command already applied")
        if self._before is not None and self._document.title != self._before:
            raise RuntimeError("document changed before redo")
        before = self._document.title
        self._document.rename(self._title)
        self._before = before
        self._applied = True

    def undo(self) -> None:
        if not self._applied or self._before is None:
            raise RuntimeError("command is not applied")
        if self._document.title != self._title:
            raise RuntimeError("document changed before undo")
        self._document.rename(self._before)
        self._applied = False


class History:
    """One document's history; submit fresh commands, then let history call them."""

    def __init__(self) -> None:
        self._done: list[Command] = []
        self._undone: list[Command] = []

    def submit(self, command: Command) -> None:
        # A fresh user action replaces the redo branch only after success.
        command.execute()
        self._done.append(command)
        self._undone.clear()

    def undo(self) -> bool:
        if not self._done:
            return False
        command = self._done[-1]
        command.undo()
        self._done.pop()
        self._undone.append(command)
        return True

    def redo(self) -> bool:
        if not self._undone:
            return False
        command = self._undone[-1]
        command.execute()
        self._undone.pop()
        self._done.append(command)
        return True

    def depths(self) -> tuple[int, int]:
        return len(self._done), len(self._undone)


def main() -> None:
    document = Document("Draft")
    history = History()
    history.submit(Rename(document, "Review"))
    history.submit(Rename(document, "Ready"))
    print(document.title, history.depths())
    history.undo()
    print(document.title, history.depths())
    history.redo()
    print(document.title, history.depths())
    history.undo()
    try:
        history.submit(Rename(document, " "))
    except ValueError as error:
        print("rejected:", error)
    print(document.title, history.depths())
    history.submit(Rename(document, "Published"))
    print(document.title, history.depths())
    print("redo available:", history.redo())
    document.rename("Outside edit")  # Deliberately violate ownership to test rejection.
    try:
        history.undo()
    except RuntimeError as error:
        print("undo rejected:", error)
    print(document.title, history.depths())


if __name__ == "__main__":
    main()
