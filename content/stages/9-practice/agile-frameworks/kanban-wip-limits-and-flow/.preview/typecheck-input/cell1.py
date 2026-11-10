board: dict[str, list[str]] = {
    "Ready": ["E", "F"],
    "Develop": ["A", "B"],
    "Review": ["C", "D"],
    "Done": [],
}
print("Started, unfinished:", len(board["Develop"]) + len(board["Review"]))
print("Review has room:", len(board["Review"]) < 2)