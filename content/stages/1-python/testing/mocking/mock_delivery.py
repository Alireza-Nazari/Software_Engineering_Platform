OUTBOX: list[tuple[str, str]] = []


def send_receipt(address: str, body: str) -> None:
    OUTBOX.append((address, body))
