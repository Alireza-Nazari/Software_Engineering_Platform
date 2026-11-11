import early_orders

LABEL = early_orders.PREFIX


def receipt(number: int) -> str:
    return f"{LABEL} #{number}"
