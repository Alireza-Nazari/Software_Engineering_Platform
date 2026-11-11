import argparse

def line_total(price: int, quantity: int) -> int:
    return price * quantity

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--quantity", type=int, default=1)
    args = parser.parse_args()
    print(line_total(1200, args.quantity))

if __name__ == "__main__":
    main()
