"""An educational, unbalanced BST set for unique integer keys (Python 3.13)."""

from __future__ import annotations


class Node:
    def __init__(self, key: int) -> None:
        self.key = key
        self.left: Node | None = None
        self.right: Node | None = None


def contains(root: Node | None, key: int) -> bool:
    current = root
    while current is not None:
        if key == current.key:
            return True
        current = current.left if key < current.key else current.right
    return False


def next_at_or_after(root: Node | None, key: int) -> int | None:
    best: int | None = None
    current = root
    while current is not None:
        if key == current.key:
            return current.key
        if key < current.key:
            best = current.key
            current = current.left
        else:
            current = current.right
    return best


def insert(root: Node | None, key: int) -> Node:
    if root is None:
        return Node(key)
    if key < root.key:
        root.left = insert(root.left, key)
    elif key > root.key:
        root.right = insert(root.right, key)
    return root


def delete(root: Node | None, key: int) -> Node | None:
    if root is None:
        return None
    if key < root.key:
        root.left = delete(root.left, key)
    elif key > root.key:
        root.right = delete(root.right, key)
    else:
        if root.left is None:
            return root.right
        if root.right is None:
            return root.left
        successor = root.right
        while successor.left is not None:
            successor = successor.left
        root.key = successor.key
        root.right = delete(root.right, successor.key)
    return root


def inorder(root: Node | None) -> list[int]:
    result: list[int] = []
    stack: list[Node] = []
    current = root
    while current is not None or stack:
        while current is not None:
            stack.append(current)
            current = current.left
        current = stack.pop()
        result.append(current.key)
        current = current.right
    return result


if __name__ == "__main__":
    tree: Node | None = None
    for value in [40, 20, 60, 50, 55, 70, 50]:
        tree = insert(tree, value)
    print("start:", inorder(tree))
    print("contains 55, 99:", contains(tree, 55), contains(tree, 99))
    for query in [45, 56, 71]:
        print(f"next at or after {query}:", next_at_or_after(tree, query))
    for value in [40, 20, 50, 999]:
        tree = delete(tree, value)
        print(f"delete {value}:", inorder(tree))
