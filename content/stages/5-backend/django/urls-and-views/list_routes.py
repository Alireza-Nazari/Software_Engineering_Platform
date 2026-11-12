from collections.abc import Iterable, Iterator

from django.urls import URLPattern, URLResolver, get_resolver


def walk(
    patterns: Iterable[URLPattern | URLResolver], prefix: str = ""
) -> Iterator[tuple[str, str | None]]:
    for entry in patterns:
        if isinstance(entry, URLResolver):
            yield from walk(entry.url_patterns, prefix + str(entry.pattern))
        else:
            yield prefix + str(entry.pattern), entry.name


for route, name in walk(get_resolver().url_patterns):
    print(f"{route:<20} name={name}")
