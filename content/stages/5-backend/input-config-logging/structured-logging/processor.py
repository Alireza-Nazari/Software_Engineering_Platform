import logging

import structlog
from structlog.typing import EventDict, FilteringBoundLogger


def add_schema_version(
    logger: object, method_name: str, event_dict: EventDict
) -> EventDict:
    event_dict["schema_version"] = 1
    return event_dict


structlog.configure(
    processors=[
        structlog.processors.add_log_level,
        add_schema_version,
        structlog.processors.JSONRenderer(sort_keys=True, allow_nan=False),
    ],
    wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
    logger_factory=structlog.PrintLoggerFactory(),
)
log: FilteringBoundLogger = structlog.get_logger()
log.info("order_completed", duration_ms=12)
