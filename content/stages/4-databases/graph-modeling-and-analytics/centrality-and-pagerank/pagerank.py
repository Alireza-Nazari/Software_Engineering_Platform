"""Uniform, unweighted PageRank for a small directed graph; Python 3.13."""

from math import isfinite

Graph = dict[str, tuple[str, ...]]


def pagerank(
    graph: Graph,
    damping: float = 0.8,
    tolerance: float = 1e-10,
    max_iterations: int = 200,
) -> tuple[dict[str, float], int, float]:
    """Return probabilities, iterations, and the final total absolute change."""
    if not 0 <= damping < 1:
        raise ValueError("damping must be in [0, 1)")
    if not isfinite(tolerance) or tolerance <= 0 or max_iterations < 1:
        raise ValueError("positive finite tolerance and iteration limit required")
    if any(target not in graph for targets in graph.values() for target in targets):
        raise ValueError("every target must be a graph key")
    if not graph:
        return {}, 0, 0.0

    count = len(graph)
    rank = dict.fromkeys(graph, 1.0 / count)
    for iteration in range(1, max_iterations + 1):
        dangling = sum(rank[node] for node, targets in graph.items() if not targets)
        base = (1 - damping) / count + damping * dangling / count
        next_rank = dict.fromkeys(graph, base)
        for source, targets in graph.items():
            if targets:
                share = damping * rank[source] / len(targets)
                for target in targets:
                    next_rank[target] += share
        change = sum(abs(next_rank[node] - rank[node]) for node in graph)
        rank = next_rank
        if change < tolerance:
            return rank, iteration, change
    raise RuntimeError("PageRank did not converge within max_iterations")


if __name__ == "__main__":
    graph: Graph = {"A": ("B", "C"), "B": ("C",), "C": ("A",), "D": ("C",)}
    scores, iterations, change = pagerank(graph)
    for node in sorted(scores, key=lambda node: (-scores[node], node)):
        print(f"{node}: {scores[node]:.6f}")
    print(f"total: {sum(scores.values()):.6f}")
    print("converged:", change < 1e-10)

    graph["D"] = ()
    with_sink, sink_iterations, sink_change = pagerank(graph)
    print(f"with dangling D, total: {sum(with_sink.values()):.6f}")
    print("empty:", pagerank({})[0])
