import logging

import structlog
from structlog.typing import EventDict, FilteringBoundLogger


def add_schema_version(
    logger: object, method_name: str, event_dict: EventDict
) -> EventDict:
    event_dict["schema_version"] = 1
    return event_dict


def configure_logging() -> None:
    structlog.configure(
        processors=[
            structlog.processors.add_log_level,
            structlog.processors.TimeStamper(fmt="iso", utc=True),
            add_schema_version,
            structlog.processors.format_exc_info,
            structlog.processors.JSONRenderer(sort_keys=True, allow_nan=False),
        ],
        wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
        logger_factory=structlog.PrintLoggerFactory(),
        # Optional speed-up: reuse the resolved logger. No visible effect here.
        cache_logger_on_first_use=True,
    )


def record_order(
    log: FilteringBoundLogger, order_id: str, quantity: int, duration_ms: int
) -> None:
    order = log.bind(order_id=order_id)
    if quantity <= 0:
        order.warning("order_rejected", reason="invalid_quantity")
        return
    order.info("order_completed", quantity=quantity, duration_ms=duration_ms)


def main() -> None:
    configure_logging()
    log: FilteringBoundLogger = structlog.get_logger().bind(service="checkout")
    # Fixed measurements keep the query result reproducible; timestamps are real.
    record_order(log, "o-17", quantity=2, duration_ms=12)
    record_order(log, "o-18", quantity=0, duration_ms=0)
    record_order(log, "o-19", quantity=1, duration_ms=80)


if __name__ == "__main__":
    main()
