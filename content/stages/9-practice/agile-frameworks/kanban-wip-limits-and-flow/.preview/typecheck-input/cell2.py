def can_start(
    develop: int, review: int, develop_limit: int, total_limit: int
) -> bool:
    return develop < develop_limit and develop + review < total_limit

print("Before D finishes:", can_start(2, 2, 2, 4))
print("After D finishes:", can_start(2, 1, 2, 4))
print("After B enters Review:", can_start(1, 2, 2, 4))