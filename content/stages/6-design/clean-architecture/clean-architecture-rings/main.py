import argparse

from adapters import MemoryStock, handle
from entities import Stock
from use_cases import ReserveStock


def main() -> None:
    parser = argparse.ArgumentParser(description="Reserve demo stock")
    parser.add_argument("sku")
    parser.add_argument("quantity")
    args = parser.parse_args()
    store = MemoryStock([Stock("PEN", 5)])
    use_case = ReserveStock(store)
    print(handle(args.sku, args.quantity, use_case))


if __name__ == "__main__":
    main()
