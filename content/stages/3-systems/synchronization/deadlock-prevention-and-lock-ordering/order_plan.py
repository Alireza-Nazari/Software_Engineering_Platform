def lock_order(source: int, destination: int) -> list[int]:
    return sorted({source, destination})


print(lock_order(20, 10))
print(lock_order(10, 20))
print(lock_order(10, 10))
