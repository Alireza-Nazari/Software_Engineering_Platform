from collections import Counter, deque
from dataclasses import dataclass


@dataclass(frozen=True)
class Job:
    request_id: str
    product: str


def recommend(product: str) -> str:
    if product == "unknown":
        raise ValueError("no recommendation rule")
    return "filter" if product == "coffee" else "storage box"


def main() -> None:
    queue: deque[Job] = deque()
    counts: Counter[str] = Counter()
    capacity = 2
    dark_enabled = True

    for request_id, product in (("r1", "coffee"), ("r2", "unknown"), ("r3", "tea")):
        if not dark_enabled:
            counts["disabled"] += 1
        elif len(queue) >= capacity:
            counts["queue_full"] += 1
        else:
            queue.append(Job(request_id, product))
            counts["accepted"] += 1
        print(request_id, "response: checkout complete")

    while queue:
        job = queue.popleft()
        try:
            recommend(job.product)  # Result is never attached to a response.
        except ValueError:
            counts["candidate_error"] += 1
        else:
            counts["completed"] += 1

    print("accepted:", counts["accepted"])
    print("completed:", counts["completed"])
    print("candidate_error:", counts["candidate_error"])
    print("queue_full:", counts["queue_full"])


if __name__ == "__main__":
    main()
