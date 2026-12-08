from orders import checkout
from receipt_text import TextReceiptWriter


def main() -> None:
    print(checkout(7, 1200, TextReceiptWriter()))


if __name__ == "__main__":
    main()
