from threading import Condition

changed = Condition()
items: list[str] = []
with changed:
    print(changed.wait_for(lambda: bool(items), timeout=0))
    items.append("ready")
    print(changed.wait_for(lambda: bool(items), timeout=0))
    print(items.pop())
