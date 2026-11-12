import json
from pathlib import Path

import click


def summarize(text: str) -> dict[str, int]:
    return {"lines": len(text.splitlines()), "words": len(text.split())}


@click.command()
@click.argument(
    "source",
    type=click.Path(exists=True, dir_okay=False, readable=True, path_type=Path),
)
@click.option("--format", "output_format", type=click.Choice(["text", "json"]), default="text")
def main(source: Path, output_format: str) -> None:
    """Count lines and words in a UTF-8 file."""
    try:
        counts = summarize(source.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise click.ClickException(f"input file disappeared: {source}") from error
    except OSError as error:
        raise click.ClickException(f"cannot read {source}: {error.strerror}") from error
    except UnicodeError as error:
        raise click.ClickException("input is not valid UTF-8") from error
    if output_format == "json":
        click.echo(json.dumps(counts, sort_keys=True))
    else:
        click.echo(f"lines={counts['lines']} words={counts['words']}")


if __name__ == "__main__":
    main()
