from broken_orders import PREFIX


def receipt(number: int) -> str:
    return f"{PREFIX} #{number}"
