"""A small cache experiment using only the standard library."""

from functools import lru_cache

source = {"page_size": 10}


@lru_cache(maxsize=1)
def get_limit() -> int:
    return source["page_size"]


print(get_limit())
source["page_size"] = 25
print(get_limit())
stats = get_limit.cache_info()
print("hits", stats.hits, "misses", stats.misses)
get_limit.cache_clear()
print(get_limit())
