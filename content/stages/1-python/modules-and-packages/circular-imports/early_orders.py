import early_receipts

PREFIX = "Order"


def checkout(number: int) -> str:
    return early_receipts.receipt(number)
