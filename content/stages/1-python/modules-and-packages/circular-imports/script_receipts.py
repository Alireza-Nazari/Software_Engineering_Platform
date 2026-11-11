import script_orders


def receipt(number: int) -> str:
    return f"{script_orders.PREFIX} #{number}"
