import os


def parse_flag(raw: str | None) -> bool:
    if raw is None:
        return False
    normalized = raw.strip().lower()
    if normalized not in {"true", "false"}:
        raise ValueError("COMPACT_RECEIPT must be true or false")
    return normalized == "true"


def main() -> None:
    compact = parse_flag(os.getenv("COMPACT_RECEIPT"))
    print("compact" if compact else "standard")


if __name__ == "__main__":
    main()
