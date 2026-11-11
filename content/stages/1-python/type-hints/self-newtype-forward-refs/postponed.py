from __future__ import annotations

from typing import get_type_hints


class Stop:
    def __init__(self, name: str, next_stop: Stop | None = None) -> None:
        self.name = name
        self.next_stop = next_stop


print(Stop.__init__.__annotations__["next_stop"])
print(get_type_hints(Stop.__init__)["next_stop"] == Stop | None)
