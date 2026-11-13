"""Inspect one temporary file's lifecycle without leaving a file behind."""

from tempfile import TemporaryFile


def main() -> None:
    with TemporaryFile(mode="w+b", dir=".") as scratch:
        scratch.write(b"build ready\n")
        scratch.seek(0)
        print("data:", scratch.read().decode("ascii").strip())
        print("open:", not scratch.closed)
    print("closed:", scratch.closed)
    try:
        scratch.read()
    except ValueError:
        print("read after close: rejected by Python")


if __name__ == "__main__":
    main()
