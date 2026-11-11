from shop_cycle.orders import PREFIX


def receipt(number: int) -> str:
    return f"{PREFIX} #{number}"
