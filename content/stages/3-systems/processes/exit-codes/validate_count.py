import sys


def main(args: list[str]) -> int:
    if len(args) != 1:
        print("usage: validate_count.py INTEGER", file=sys.stderr)
        return 2
    try:
        count = int(args[0])
    except ValueError:
        print("count must be an integer", file=sys.stderr)
        return 2
    if count <= 0:
        print("count must be positive", file=sys.stderr)
        return 1
    print(f"accepted={count}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
