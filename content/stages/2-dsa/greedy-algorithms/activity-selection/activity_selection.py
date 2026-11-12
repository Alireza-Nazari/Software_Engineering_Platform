"""Select a maximum number of half-open activities; requires Python 3.13+."""

type Activity = tuple[int, int, str]

def select_activities(activities: list[Activity]) -> list[Activity]:
    for start, finish, name in activities:
        if start >= finish:
            raise ValueError("activities must have positive duration")

    chosen: list[Activity] = []
    last_finish: int | None = None
    for activity in sorted(activities, key=lambda item: item[1]):
        start, finish, name = activity
        if last_finish is None or start >= last_finish:
            chosen.append(activity)
            last_finish = finish
    return chosen

requests = [(4, 6, "D"), (1, 3, "A"), (5, 7, "E"),
            (2, 4, "B"), (3, 5, "C")]
print([item[2] for item in select_activities(requests)])
print(select_activities([]))
print(select_activities([(-4, -2, "early"), (-2, 0, "later")]))
