import sys

import script_receipts

print("executing script_orders.py as", __name__)

PREFIX = "Order"


def checkout(number: int) -> str:
    return script_receipts.receipt(number)


if __name__ == "__main__":
    print(checkout(7))
    print("same module object?", script_receipts.script_orders is sys.modules["__main__"])
