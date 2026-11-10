from .. import rates
from .formatting import label


def main() -> None:
    print(label(3 * rates.RATE))


if __name__ == "__main__":
    main()
