"""Readable Louvain for tiny, undirected, nonnegative weighted graphs.

This teaching implementation recomputes modularity for each candidate move.
It favors inspectability over speed and is not a replacement for Neo4j GDS.
An adjacency entry on the diagonal stores twice the weight of a self-loop.
"""

from math import isfinite

type Graph = dict[str, dict[str, float]]


def modularity(graph: Graph, labels: dict[str, str]) -> float:
    twice_weight = sum(sum(neighbors.values()) for neighbors in graph.values())
    if twice_weight == 0:
        return 0.0  # Explicit convention for a graph with no positive weight.
    internal: dict[str, float] = {}
    volume: dict[str, float] = {}
    for node, neighbors in graph.items():
        group = labels[node]
        volume[group] = volume.get(group, 0.0) + sum(neighbors.values())
        internal[group] = internal.get(group, 0.0) + sum(
            weight for other, weight in neighbors.items() if labels[other] == group
        )
    return sum(
        internal[group] / twice_weight - (degree / twice_weight) ** 2
        for group, degree in volume.items()
    )


def local_moves(graph: Graph) -> dict[str, str]:
    labels = {node: node for node in graph}
    changed = True
    while changed:
        changed = False
        for node in sorted(graph):
            original = labels[node]
            best_group = original
            best_score = modularity(graph, labels)
            candidates = {labels[other] for other in graph[node]} | {original}
            for candidate in sorted(candidates):
                labels[node] = candidate
                score = modularity(graph, labels)
                if score > best_score + 1e-12:
                    best_group, best_score = candidate, score
            labels[node] = best_group
            changed |= best_group != original
    return labels


def louvain(graph: Graph) -> tuple[list[list[str]], list[float]]:
    for node, neighbors in graph.items():
        for other, weight in neighbors.items():
            if other not in graph or not isfinite(weight) or weight < 0:
                raise ValueError("Weights must be finite and nonnegative; all nodes must exist")
            if graph[other].get(node) != weight:
                raise ValueError("The adjacency map must be symmetric")

    current = {node: dict(neighbors) for node, neighbors in graph.items()}
    members = {node: {node} for node in graph}
    scores: list[float] = []
    while current:
        labels = local_moves(current)
        groups = sorted(set(labels.values()))
        scores.append(modularity(current, labels))
        if len(groups) == len(current):
            break

        compressed: Graph = {group: {} for group in groups}
        next_members: dict[str, set[str]] = {group: set() for group in groups}
        for node, neighbors in current.items():
            group = labels[node]
            next_members[group].update(members[node])
            for other, weight in neighbors.items():
                target = labels[other]
                compressed[group][target] = compressed[group].get(target, 0.0) + weight
        current, members = compressed, next_members

    return sorted(sorted(group) for group in members.values()), scores


def main() -> None:
    graph: Graph = {node: {} for node in "ABCDEF"}
    for left, right in [("A", "B"), ("A", "C"), ("B", "C"),
                        ("C", "D"), ("D", "E"), ("D", "F"), ("E", "F")]:
        graph[left][right] = graph[right][left] = 1.0
    singletons = {node: node for node in graph}
    triangles = {node: ("left" if node in "ABC" else "right") for node in graph}
    together = {node: "all" for node in graph}
    print(f"Singletons: {modularity(graph, singletons):.6f}")
    print(f"Two triangles: {modularity(graph, triangles):.6f}")
    print(f"One group: {modularity(graph, together):.6f}")
    communities, scores = louvain(graph)
    print("Communities:", communities)
    print("Level scores:", [round(score, 6) for score in scores])


if __name__ == "__main__":
    main()
