"""Run this finite service simulation with Python 3.13."""
import logging
import logging.config
import os

LEVELS = {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}


def configure_logging(raw_level: str) -> None:
    level = raw_level.strip().upper()
    if level not in LEVELS:
        raise ValueError("LOG_LEVEL must be DEBUG, INFO, WARNING, ERROR, or CRITICAL")
    logging.config.dictConfig({
        "version": 1,
        "disable_existing_loggers": False,
        "formatters": {
            "plain": {"format": "%(levelname)s %(name)s %(message)s"},
        },
        "handlers": {
            "console": {
                "class": "logging.StreamHandler",
                "stream": "ext://sys.stdout",
                "formatter": "plain",
                "level": "DEBUG",
            },
        },
        "root": {"level": "WARNING", "handlers": ["console"]},
        "loggers": {
            "orders": {"level": level, "handlers": [], "propagate": True},
        },
    })


def main() -> None:
    configure_logging(os.environ.get("LOG_LEVEL", "INFO"))
    logger = logging.getLogger("orders.delivery")
    logger.info("service started")
    logger.debug("delivery attempt=%s", 1)
    logger.warning("delivery delayed; retry scheduled attempt=%s", 1)
    logger.info("delivery completed order=%s", "demo-42")


if __name__ == "__main__":
    main()
