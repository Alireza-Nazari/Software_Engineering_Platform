review: list[tuple[str, bool]] = [("C", True), ("D", False)]
limit = 2
buggy_count = sum(1 for _, blocked in review if not blocked)
actual_count = len(review)
print("Buggy count:", buggy_count)
print("Buggy admission:", buggy_count < limit)
print("Actual count:", actual_count)
print("Correct admission:", actual_count < limit)