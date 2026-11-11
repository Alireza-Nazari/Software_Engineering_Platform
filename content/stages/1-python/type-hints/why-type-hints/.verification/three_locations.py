def remaining(stock: int, reserved: int) -> int:
    available: int = stock - reserved
    return available

print(remaining(8, 3))
