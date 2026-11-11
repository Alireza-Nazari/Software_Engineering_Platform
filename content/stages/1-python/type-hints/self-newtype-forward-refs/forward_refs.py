from typing import get_type_hints


class Stop:
    def __init__(self, name: str, next_stop: "Stop | None" = None) -> None:
        self.name = name
        self.next_stop = next_stop


end = Stop("Museum")
start = Stop("Library", end)
print(start.name)
if start.next_stop is not None:
    print(start.next_stop.name)
print(get_type_hints(Stop.__init__)["next_stop"] == Stop | None)
