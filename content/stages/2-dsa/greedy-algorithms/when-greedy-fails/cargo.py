"""Compare value-per-weight greediness with every subset of three crates."""

from fractions import Fraction
from itertools import product

items = [("A", 5, 9), ("B", 4, 7), ("C", 4, 7)]
capacity = 8
remaining = capacity
greedy_names: list[str] = []
greedy_value = 0
for name, weight, value in sorted(
    items, key=lambda item: Fraction(item[2], item[1]), reverse=True
):
    if weight <= remaining:
        greedy_names.append(name)
        greedy_value += value
        remaining -= weight

best_names: list[str] = []
best_value = 0
for flags in product([False, True], repeat=len(items)):
    chosen = [item for item, take in zip(items, flags) if take]
    weight = sum(item[1] for item in chosen)
    value = sum(item[2] for item in chosen)
    if weight <= capacity and value > best_value:
        best_names = [item[0] for item in chosen]
        best_value = value

print("greedy:", greedy_names, greedy_value)
print("exact:", best_names, best_value)
