import inspect


def label(name: str) -> str:
    """Build a display label."""
    return f"[{name}]"


if __name__ == "__main__":
    print(inspect.getsource(label).rstrip())
    try:
        inspect.getsource(len)
    except (OSError, TypeError):
        print("Source unavailable for len")
