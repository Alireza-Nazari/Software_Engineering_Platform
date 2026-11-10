def can_accept_review(items: list[tuple[str, bool]], limit: int) -> bool:
    return len(items) < limit
