from dataclasses import dataclass


class InvalidTitle(ValueError):
    """The task title is blank after trimming whitespace."""


@dataclass(frozen=True)
class Task:
    title: str

    def __post_init__(self) -> None:
        title = self.title.strip()
        if not title:
            raise InvalidTitle("title must not be blank")
        object.__setattr__(self, "title", title)
