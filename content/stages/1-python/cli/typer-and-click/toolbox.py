from typing import Annotated

import typer

app = typer.Typer(add_completion=False)


@app.callback()
def main() -> None:
    """Small tools with explicit subcommands."""


@app.command()
def greet(
    name: Annotated[str, typer.Argument(help="Person to greet.")],
    times: Annotated[int, typer.Option(min=1, max=3, help="Repetitions.")] = 1,
) -> None:
    """Greet a person."""
    for _ in range(times):
        print(f"Hello, {name}!")


@app.command()
def status() -> None:
    """Report readiness."""
    print("ready")


if __name__ == "__main__":
    app()
