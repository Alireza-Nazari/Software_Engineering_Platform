def per_person(total: int, count: int) -> float:
    return total / count


def checkout() -> float:
    guests: list[str] = []
    return per_person(24, len(guests))


checkout()
