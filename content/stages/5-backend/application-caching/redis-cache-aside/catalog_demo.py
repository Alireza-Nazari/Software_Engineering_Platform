"""Run against a disposable Redis server on 127.0.0.1:6391."""

import json
import sqlite3
import sys
import time
from urllib.parse import quote

from redis import Redis
from redis.backoff import NoBackoff
from redis.exceptions import RedisError
from redis.retry import Retry


def product_key(tenant: str, product_id: int) -> str:
    if not tenant or product_id < 1:
        raise ValueError("Tenant and positive product ID are required")
    return f"shop:lab:catalog:v1:tenant:{quote(tenant, safe='')}:product:{product_id}"


class Catalog:
    def __init__(self, db: sqlite3.Connection, cache: Redis) -> None:
        self.db = db
        self.cache = cache
        self.db_reads = 0
        self.cache_errors = 0
        self.bad_payloads = 0

    def name(self, tenant: str, product_id: int) -> str | None:
        # The caller must already be authorized for this tenant.
        key = product_key(tenant, product_id)
        cache_available = True
        try:
            raw: object = self.cache.get(key)
        except RedisError:
            self.cache_errors += 1
            cache_available = False
            raw = None

        if raw is not None:
            if isinstance(raw, str):
                try:
                    document = json.loads(raw)
                except json.JSONDecodeError:
                    document = None
                if isinstance(document, dict):
                    name: object = document.get("name")
                    if isinstance(name, str):
                        return name
            self.bad_payloads += 1

        self.db_reads += 1
        row = self.db.execute(
            "SELECT name FROM products WHERE tenant = ? AND id = ?",
            (tenant, product_id),
        ).fetchone()
        if row is None:
            return None  # Do not cache missing rows in this example.
        name = row[0]
        if not isinstance(name, str):
            raise TypeError("Database product name must be a string")

        payload = json.dumps({"name": name}, separators=(",", ":"))
        if cache_available:
            try:
                self.cache.set(key, payload, ex=60)
            except RedisError:
                self.cache_errors += 1
        return name


def make_client() -> Redis:
    # protocol=2 pins RESP2 (redis-py 8 defaults to RESP3), so replies are
    # plain strings and None, which is what Catalog.name checks for.
    return Redis(
        host="127.0.0.1", port=6391, decode_responses=True, protocol=2,
        socket_connect_timeout=0.1, socket_timeout=0.1,
        retry=Retry(NoBackoff(), 0),
    )


def outage() -> None:
    """Run with the Redis server stopped: the database still answers."""
    cache = make_client()
    db = sqlite3.connect(":memory:")
    try:
        db.execute("CREATE TABLE products (tenant TEXT, id INTEGER, name TEXT)")
        db.execute("INSERT INTO products VALUES ('acme', 7, 'Ceramic mug')")
        catalog = Catalog(db, cache)
        started = time.perf_counter()
        result = catalog.name("acme", 7)
        elapsed_ms = (time.perf_counter() - started) * 1000
        print(f"name: {result}, cache errors: {catalog.cache_errors}, "
              f"database reads: {catalog.db_reads}")
        print("returned quickly:", elapsed_ms < 500)
    finally:
        db.close()
        cache.close()


def main() -> None:
    cache = make_client()
    db = sqlite3.connect(":memory:")
    keys = [product_key("acme", 7), product_key("beta", 7), product_key("acme", 99)]
    try:
        # This reset is for the isolated lab, never a request handler.
        cache.delete(*keys)
        db.execute(
            "CREATE TABLE products (tenant TEXT, id INTEGER, name TEXT, "
            "PRIMARY KEY (tenant, id))"
        )
        db.executemany("INSERT INTO products VALUES (?, ?, ?)", [
            ("acme", 7, "Ceramic mug"), ("beta", 7, "Steel bottle"),
        ])
        db.commit()
        catalog = Catalog(db, cache)
        print("first:", catalog.name("acme", 7))
        print("repeat:", catalog.name("acme", 7))
        print("other tenant:", catalog.name("beta", 7))
        cache.set(keys[0], '{"name":42}', ex=60)
        print("repaired:", catalog.name("acme", 7))
        print("missing:", catalog.name("acme", 99))
        print("database reads:", catalog.db_reads)
        print("bad payloads:", catalog.bad_payloads)
    finally:
        db.close()
        try:
            cache.delete(*keys)
        finally:
            cache.close()


if __name__ == "__main__":
    if "--outage" in sys.argv[1:]:
        outage()
    else:
        main()
