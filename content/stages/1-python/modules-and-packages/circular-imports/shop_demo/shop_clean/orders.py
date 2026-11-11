from shop_clean.receipts import receipt


def checkout(number: int) -> str:
    return receipt(number)
