import typer


def main(name: str, times: int = 1) -> None:
    """Greet a person TIMES times."""
    for _ in range(times):
        print(f"Hello, {name}!")


if __name__ == "__main__":
    typer.run(main)
