import asyncio
from pathlib import Path


async def main() -> None:
    source = await asyncio.to_thread(Path(__file__).read_text, encoding="utf-8")
    print("loaded Python source:", source.startswith("import asyncio"))


if __name__ == "__main__":
    asyncio.run(main())
