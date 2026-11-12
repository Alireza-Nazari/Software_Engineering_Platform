from typing import Annotated

import typer


def main(
    name: str,
    times: Annotated[int, typer.Option(min=1, max=3)] = 1,
    loud: Annotated[bool, typer.Option("--loud", help="Use uppercase text.")] = False,
) -> None:
    """Greet a person up to three times."""
    message = f"Hello, {name}!"
    for _ in range(times):
        print(message.upper() if loud else message)


if __name__ == "__main__":
    typer.run(main)
