"""Show the Redis hop without a web server. Requires a local Redis server."""

import asyncio
import os

from redis.asyncio import Redis


async def main() -> None:
    client = Redis.from_url(
        os.environ.get("REDIS_URL", "redis://127.0.0.1:6379/0"),
        decode_responses=True,
        protocol=2,
    )
    channel = "academy:local:isolated-probe:v1"
    try:
        async with client.pubsub() as a, client.pubsub() as b:
            async with asyncio.timeout(5):
                for subscriber in (a, b):
                    await subscriber.subscribe(channel)
                    async for item in subscriber.listen():
                        if item["type"] == "subscribe":
                            break
                count = await client.publish(channel, "hello")
                print("Redis subscribers:", count)
                for name, subscriber in (("A", a), ("B", b)):
                    async for item in subscriber.listen():
                        if item["type"] == "message":
                            print(name, "received:", item["data"])
                            break
    finally:
        await client.aclose()


if __name__ == "__main__":
    asyncio.run(main())
