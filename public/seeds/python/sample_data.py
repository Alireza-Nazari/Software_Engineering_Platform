"""SE Academy setup module "sample_data" (RunnableCell setup="sample_data").

Executed before the cell's code, so these names are available directly; it can also be
imported by name (import sample_data). Keep it deterministic: verify-code runs it too.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Person:
    name: str
    age: int
    city: str


PEOPLE = [
    Person("Ada", 36, "London"),
    Person("Alan", 41, "Manchester"),
    Person("Grace", 85, "New York"),
    Person("Edsger", 72, "Amsterdam"),
    Person("Barbara", 84, "Boston"),
]

SCORES = {"Ada": 91, "Alan": 88, "Grace": 95, "Edsger": 79, "Barbara": 90}

WORDS = "the quick brown fox jumps over the lazy dog the end".split()
