"""A serial, in-process catalog response-cache demonstration; Python 3.13."""

from dataclasses import dataclass
import json


@dataclass(frozen=True)
class Entry:
    body: bytes
    expires_at: int


class Catalog:
    def __init__(self) -> None:
        self.price = 20
        self.builds = 0
        self.entries: dict[str, Entry] = {}

    def render(self, language: str, member: bool) -> bytes:
        self.builds += 1
        name = {"en": "Mug", "fr": "Tasse"}[language]
        price = self.price - 2 if member else self.price
        return json.dumps(
            {"name": name, "price": price},
            sort_keys=True, separators=(",", ":"),
        ).encode("utf-8")

    def get(
        self, language: str, now: int, *, member: bool = False
    ) -> tuple[bytes, dict[str, str], str]:
        if language not in {"en", "fr"}:
            raise ValueError("unsupported language")
        headers = {
            "Content-Type": "application/json",
            "Vary": "Accept-Language",
        }
        # Membership is supplied by trusted authentication code.
        if member:
            headers["Cache-Control"] = "no-store"
            return self.render(language, member), headers, "BYPASS"

        headers["Cache-Control"] = "public, no-cache"
        entry = self.entries.get(language)
        source = "HIT"
        if entry is None or now >= entry.expires_at:
            entry = Entry(self.render(language, False), now + 10)
            self.entries[language] = entry
            source = "MISS"
        return entry.body, headers, source


def main() -> None:
    catalog = Catalog()
    for now, language, member in [
        (0, "en", False), (5, "en", False), (6, "fr", False),
        (7, "en", True), (8, "en", False), (10, "en", False),
    ]:
        if now == 8:
            catalog.price = 22
        body, headers, source = catalog.get(language, now, member=member)
        print(now, language, source, body.decode(), headers["Cache-Control"])
    print("builds:", catalog.builds)


if __name__ == "__main__":
    main()
