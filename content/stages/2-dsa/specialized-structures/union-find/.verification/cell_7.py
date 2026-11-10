groups = [{0, 1}, {2, 3}, {4}]
groups[0].update(groups[1])
del groups[1]
print([sorted(group) for group in groups])
print(any(1 in group and 3 in group for group in groups))
