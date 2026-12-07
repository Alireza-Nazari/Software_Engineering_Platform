from contracts import Receipt, ReceiptWriter


def checkout(number: int, cents: int, writer: ReceiptWriter) -> str:
    if cents < 0:
        raise ValueError("cents must be nonnegative")
    receipt = Receipt(number, cents)
    return writer.render(receipt)
