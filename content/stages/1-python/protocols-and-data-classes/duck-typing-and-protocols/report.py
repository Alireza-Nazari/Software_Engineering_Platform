from typing import Protocol


class TextSource(Protocol):
    def read(self) -> str:
        raise NotImplementedError


class LegacyFeed:
    def fetch(self) -> bytes:
        return b"build passed"


class FeedAdapter:
    def __init__(self, feed: LegacyFeed) -> None:
        self.feed = feed

    def read(self) -> str:
        return self.feed.fetch().decode("utf-8")


class TestSource:
    def read(self) -> str:
        return "test data"


def report(source: TextSource) -> str:
    return f"Report: {source.read().upper()}"


print(report(FeedAdapter(LegacyFeed())))
print(report(TestSource()))
