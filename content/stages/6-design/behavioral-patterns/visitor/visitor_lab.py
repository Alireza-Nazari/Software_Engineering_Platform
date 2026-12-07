"""Add an operation without changing the expression classes, then test it."""

from expressions import Add, Evaluate, Expr, Format, Literal, Visitor


class NodeCount(Visitor[int]):
    def visit_literal(self, node: Literal) -> int:
        return 1

    def visit_add(self, node: Add) -> int:
        return 1 + node.left.accept(self) + node.right.accept(self)


def check_contract() -> None:
    cases: list[tuple[Expr, int, str, int]] = [
        (Literal(0), 0, "0", 1),
        (Literal(-2), -2, "-2", 1),
        (Add(Literal(2), Literal(3)), 5, "(2 + 3)", 3),
        (Add(Literal(2), Add(Literal(3), Literal(4))), 9, "(2 + (3 + 4))", 5),
        (Add(Add(Literal(2), Literal(3)), Literal(4)), 9, "((2 + 3) + 4)", 5),
    ]
    counter = NodeCount()
    for expression, value, rendered, count in cases:
        assert expression.accept(Evaluate()) == value
        assert expression.accept(Format()) == rendered
        assert expression.accept(counter) == count
        assert expression.accept(counter) == count

    shared = Literal(7)
    expression = Add(shared, shared)
    assert expression.accept(Evaluate()) == 14
    assert expression.accept(counter) == 3
    assert expression.left is expression.right
    assert shared.value == 7
    print("contract checks passed: values, formatting, nesting, reuse, shared children")


if __name__ == "__main__":
    tree = Add(Literal(2), Add(Literal(3), Literal(4)))
    print("node occurrences:", tree.accept(NodeCount()))
    check_contract()
