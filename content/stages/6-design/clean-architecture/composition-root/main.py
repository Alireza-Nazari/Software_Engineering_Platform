"""Command-line entry point; importing this file does not run the application."""
import argparse

from bootstrap import Settings, application


def main() -> int:
    parser = argparse.ArgumentParser(description="Add one task")
    parser.add_argument("title")
    parser.add_argument("--backend", choices=("memory", "sqlite"), default="sqlite")
    parser.add_argument("--database", default=":memory:")
    args = parser.parse_args()
    settings = Settings(backend=args.backend, database=args.database)
    with application(settings) as add_task:
        try:
            title = add_task.execute(args.title)
        except ValueError as error:
            print(f"error: {error}")
            return 2
        print(f"saved: {title}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
