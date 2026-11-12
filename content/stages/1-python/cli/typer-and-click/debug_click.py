import click
from click.testing import CliRunner


@click.command()
@click.option("--count", required=True)  # BUG: no conversion declared.
def broken(count: int) -> None:
    click.echo(count * 2)


@click.command()
@click.option("--count", required=True, type=click.IntRange(min=1))
def fixed(count: int) -> None:
    click.echo(count * 2)


runner = CliRunner()
for command in (broken, fixed):
    result = runner.invoke(command, ["--count", "3"])
    print(result.exit_code, result.stdout.strip())
invalid = runner.invoke(fixed, ["--count", "0"])
print("invalid:", invalid.exit_code)
