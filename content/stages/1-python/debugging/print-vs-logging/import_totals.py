import argparse
import logging

logger = logging.getLogger(__name__)


def total_rows(rows: list[str]) -> int:
    total = 0
    for number, text in enumerate(rows, start=1):
        try:
            amount = int(text)
        except ValueError:
            logger.warning("skipped invalid row=%d", number)
            continue
        total += amount
        logger.debug("accepted row=%d", number)
    logger.info("finished rows=%d", len(rows))
    return total


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--debug", action="store_true")
    args = parser.parse_args()
    logging.basicConfig(
        level=logging.DEBUG if args.debug else logging.INFO,
        format="%(levelname)s %(message)s",
    )
    print(total_rows(["12", "invalid", "8"]))


if __name__ == "__main__":
    main()
