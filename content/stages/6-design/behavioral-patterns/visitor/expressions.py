"""A small expression model with separate evaluation and display operations."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Generic, TypeVar

T = TypeVar("T")


class Visitor(ABC, Generic[T]):
    @abstractmethod
    def visit_literal(self, node: Literal) -> T:
        raise NotImplementedError

    @abstractmethod
    def visit_add(self, node: Add) -> T:
        raise NotImplementedError


class Expr(ABC):
    @abstractmethod
    def accept(self, visitor: Visitor[T]) -> T:
        raise NotImplementedError


@dataclass(frozen=True)
class Literal(Expr):
    value: int

    def accept(self, visitor: Visitor[T]) -> T:
        return visitor.visit_literal(self)


@dataclass(frozen=True)
class Add(Expr):
    left: Expr
    right: Expr

    def accept(self, visitor: Visitor[T]) -> T:
        return visitor.visit_add(self)


class Evaluate(Visitor[int]):
    def visit_literal(self, node: Literal) -> int:
        return node.value

    def visit_add(self, node: Add) -> int:
        left = node.left.accept(self)
        right = node.right.accept(self)
        return left + right


class Format(Visitor[str]):
    def visit_literal(self, node: Literal) -> str:
        return str(node.value)

    def visit_add(self, node: Add) -> str:
        left = node.left.accept(self)
        right = node.right.accept(self)
        return f"({left} + {right})"


if __name__ == "__main__":
    expression = Add(Literal(2), Add(Literal(3), Literal(4)))
    print(expression.accept(Evaluate()))
    print(expression.accept(Format()))
