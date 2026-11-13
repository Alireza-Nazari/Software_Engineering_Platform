from collections.abc import Mapping
from typing import ClassVar, Final, Literal, TypedDict

class Settings(TypedDict):
    mode: Literal["compact", "full"]
    copies: int

DEFAULT_COPIES: Final[int] = 1

def load_settings(raw: Mapping[str, object]) -> Settings:
    if set(raw) - {"mode", "copies"}:
        raise ValueError("unknown setting")
    mode = raw.get("mode")
    if mode == "compact":
        selected: Literal["compact", "full"] = "compact"
    elif mode == "full":
        selected = "full"
    else:
        raise ValueError("mode must be compact or full")
    copies = raw.get("copies", DEFAULT_COPIES)
    if isinstance(copies, bool) or not isinstance(copies, int):
        raise ValueError("copies must be an integer")
    if copies < 1:
        raise ValueError("copies must be positive")
    return {"mode": selected, "copies": copies}

class Printer:
    suffix: ClassVar[str] = ".txt"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def describe(self) -> str:
        return f"{self.settings['mode']}{self.suffix} x{self.settings['copies']}"

if __name__ == "__main__":
    print(Printer(load_settings({"mode": "compact"})).describe())
    try:
        load_settings({"mode": "full", "copies": True})
    except ValueError as error:
        print(error)
