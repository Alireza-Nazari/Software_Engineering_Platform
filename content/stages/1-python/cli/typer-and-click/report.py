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
    except (OSError, UnicodeError) as error:
        raise click.ClickException("cannot read input as UTF-8") from error
    if output_format == "json":
        click.echo(json.dumps(counts, sort_keys=True))
    else:
        click.echo(f"lines={counts['lines']} words={counts['words']}")


if __name__ == "__main__":
    main()
