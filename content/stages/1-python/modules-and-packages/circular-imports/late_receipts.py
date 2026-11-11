import late_orders


def receipt(number: int) -> str:
    return f"{late_orders.PREFIX} #{number}"
