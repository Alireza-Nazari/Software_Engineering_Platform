import asyncio

from strawberry.dataloader import DataLoader


async def main() -> None:
    names = {7: "Mina", 9: "Omar", 11: "Luz"}
    calls: list[list[int]] = []

    async def fetch(keys: list[int]) -> list[str | None]:
        calls.append(keys.copy())
        return [names.get(key) for key in keys]

    serial: DataLoader[int, str | None] = DataLoader(load_fn=fetch)
    for key in [7, 9, 7]:
        await serial.load(key)
    print("serial batches:", calls)

    calls.clear()
    loader: DataLoader[int, str | None] = DataLoader(load_fn=fetch)
    values = await loader.load_many([7, 9, 7])
    print("together:", values, "batches:", calls)

    names[7] = "Mina updated"
    print("cached:", await loader.load(7))
    loader.clear(7)
    print("after clear:", await loader.load(7))

    calls.clear()
    limited: DataLoader[int, str | None] = DataLoader(
        load_fn=fetch, max_batch_size=2
    )
    await limited.load_many([7, 9, 11])
    print("limited batches:", calls)


if __name__ == "__main__":
    asyncio.run(main())
