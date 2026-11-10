import csv
from io import StringIO

snapshot = """id,state,blocked,age_days
A,Develop,no,2
B,Develop,no,3
C,Review,yes,8
D,Review,no,4
E,Ready,no,0
Z,Done,no,0
"""
limits = {"Develop": 2, "Review": 2}
counts = dict.fromkeys(limits, 0)
active: list[dict[str, str]] = []
for row in csv.DictReader(StringIO(snapshot)):
    state = row["state"]
    if state not in {"Ready", "Develop", "Review", "Done"}:
        raise ValueError(f"Unknown state: {state}")
    if state in limits:
        counts[state] += 1
        active.append(row)

for state, cap in limits.items():
    count = counts[state]
    status = "OVER" if count > cap else "FULL" if count == cap else "ROOM"
    print(f"{state}: {count}/{cap} {status}")
print(f"Total WIP: {sum(counts.values())}/4")
if active:
    oldest = max(active, key=lambda item: int(item["age_days"]))
    print(f"Oldest: {oldest['id']} ({oldest['age_days']} days)")
blocked_ids = [item["id"] for item in active if item["blocked"] == "yes"]
print("Blocked:", ", ".join(blocked_ids) or "none")