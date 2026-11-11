from broken_receipts import receipt

PREFIX = "Order"


def checkout(number: int) -> str:
    return receipt(number)
