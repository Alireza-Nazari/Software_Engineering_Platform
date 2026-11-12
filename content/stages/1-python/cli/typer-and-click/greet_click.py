import click


@click.command()
@click.argument("name")
@click.option("--times", default=1, type=click.IntRange(1, 3), show_default=True)
@click.option("--loud", is_flag=True, help="Use uppercase text.")
def main(name: str, times: int, loud: bool) -> None:
    """Greet a person up to three times."""
    message = f"Hello, {name}!"
    for _ in range(times):
        click.echo(message.upper() if loud else message)


if __name__ == "__main__":
    main()
