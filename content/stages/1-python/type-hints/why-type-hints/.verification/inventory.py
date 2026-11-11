def parse_quantity(text: str) -> int:
    quantity = int(text)
    if quantity < 0:
        raise ValueError("quantity must be nonnegative")
    return quantity

def stock_total(stock: dict[str, int]) -> int:
    return sum(stock.values())

def main() -> None:
    stock: dict[str, int] = {"pen": parse_quantity("3"), "pad": 2}
    print(stock_total(stock))
    try:
        parse_quantity("-1")
    except ValueError as error:
        print(error)

if __name__ == "__main__":
    main()
