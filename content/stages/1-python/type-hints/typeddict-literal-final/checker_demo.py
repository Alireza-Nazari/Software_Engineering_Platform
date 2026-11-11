from typing import ClassVar, Final, Literal, TypedDict

class Settings(TypedDict):
    mode: Literal["compact", "full"]

settings: Settings = {"mode": "comapct"}  # Deliberate wrong literal.
LIMIT: Final[int] = 1
LIMIT = 2  # Deliberate reassignment.

class Printer:
    suffix: ClassVar[str] = ".txt"

printer = Printer()
printer.suffix = ".log"  # Deliberate instance shadowing.
print(settings["mode"], LIMIT)
print(Printer.suffix, printer.suffix)
