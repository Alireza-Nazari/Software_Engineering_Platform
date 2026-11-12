"""Two ways to answer a conditional GET; Python 3.13."""

from hashlib import sha256
import json


def tag_of(body: bytes) -> str:
    return '"' + sha256(body).hexdigest()[:8] + '"'


class Shop:
    def __init__(self) -> None:
        self.revision = 7  # bumped whenever any catalog input changes
        self.builds = 0

    def render(self) -> bytes:
        self.builds += 1  # stands in for the database read and JSON work
        return json.dumps({"name": "Mug", "price": 20}).encode("utf-8")

    def version_a(self, if_none_match: str | None) -> int:
        """Build the body first, hash it, then compare."""
        return 304 if if_none_match == tag_of(self.render()) else 200

    def version_b(self, if_none_match: str | None) -> int:
        """Compare a cheap revision tag first; build only on a mismatch."""
        if if_none_match == f'"r{self.revision}"':
            return 304
        self.render()
        return 200


def main() -> None:
    a = Shop()
    saved = tag_of(a.render())  # the tag the browser saved earlier
    a.builds = 0
    statuses = [a.version_a(saved) for _ in range(3)]
    print("A", statuses, "builds:", a.builds)

    b = Shop()
    saved = f'"r{b.revision}"'
    statuses = [b.version_b(saved) for _ in range(3)]
    print("B", statuses, "builds:", b.builds)

    b.revision = 8  # the catalog changed, so the saved tag no longer matches
    print("B after change", b.version_b(saved), "builds:", b.builds)


main()
