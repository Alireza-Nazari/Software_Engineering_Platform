from contracts import Receipt


class TextReceiptWriter:
    def render(self, receipt: Receipt) -> str:
        return f"Order {receipt.number}: {receipt.cents} cents"
