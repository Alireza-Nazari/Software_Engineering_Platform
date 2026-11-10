def can_start(
    develop: int, review: int, develop_limit: int, total_limit: int
) -> bool:
    return develop < develop_limit and develop + review < total_limit
