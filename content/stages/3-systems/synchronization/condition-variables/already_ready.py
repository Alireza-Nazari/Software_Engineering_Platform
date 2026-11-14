from threading import Condition

changed = Condition()
items = ["repaired phone"]
with changed:
    while not items:
        changed.wait()
    print(items.pop())
