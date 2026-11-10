members: set[str] = {"A", "B", "C"}
packets: list[str] = ["A", "A", "X"]
required = 2
eligible = set(packets) & members
print("buggy success:", len(packets) >= required)
print("eligible replicas:", sorted(eligible))
print("fixed success:", len(eligible) >= required)
