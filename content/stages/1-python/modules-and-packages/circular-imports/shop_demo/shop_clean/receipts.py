from shop_clean.policy import PREFIX


def receipt(number: int) -> str:
    return f"{PREFIX} #{number}"
