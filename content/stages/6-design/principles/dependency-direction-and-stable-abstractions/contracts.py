from abc import abstractmethod
from typing import Protocol


class TextSink(Protocol):
    @abstractmethod
    def write(self, text: str) -> None:
        """Accept all text on success; failures may leave partial output."""
        raise NotImplementedError
