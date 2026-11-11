from mock_delivery import send_receipt


def receipt_text(order_id: str) -> str:
    return f"Receipt for {order_id}"


def place_order(order_id: str, address: str) -> str:
    if not order_id:
        raise ValueError("order_id is required")
    try:
        send_receipt(address, receipt_text(order_id))
    except TimeoutError:
        return "notification delayed"
    return "accepted"
