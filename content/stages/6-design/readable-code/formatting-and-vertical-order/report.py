def build_report(quantities: list[int]) -> str:
    count = item_count(quantities)
    return format_report(count)


def item_count(quantities: list[int]) -> int:
    return sum(quantities)


def format_report(count: int) -> str:
    return f"Warehouse report\nItems: {count}"


if __name__ == "__main__":
    print(build_report([4, 6, 2]))
