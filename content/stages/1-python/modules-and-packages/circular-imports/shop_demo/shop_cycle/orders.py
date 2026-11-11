from shop_cycle.receipts import receipt

PREFIX = "Order"


def checkout(number: int) -> str:
    return receipt(number)
