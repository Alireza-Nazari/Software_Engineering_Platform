"""A small function for inspecting CPython bytecode."""


def increment(x: int) -> int:
    return x + 1


if __name__ == "__main__":
    print(increment(3))
