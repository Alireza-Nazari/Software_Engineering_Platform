from order_policy import PREFIX


def receipt(number: int) -> str:
    return f"{PREFIX} #{number}"
