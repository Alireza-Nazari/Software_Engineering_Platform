import late_receipts

PREFIX = "Order"


def checkout(number: int) -> str:
    return late_receipts.receipt(number)
