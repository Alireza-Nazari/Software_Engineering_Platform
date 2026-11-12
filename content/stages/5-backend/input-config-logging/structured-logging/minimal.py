import logging

import structlog
from structlog.typing import FilteringBoundLogger

structlog.configure(
    processors=[
        structlog.processors.add_log_level,
        structlog.processors.JSONRenderer(sort_keys=True, allow_nan=False),
    ],
    wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
    logger_factory=structlog.PrintLoggerFactory(),
)
log: FilteringBoundLogger = structlog.get_logger()
log.info("order_completed", order_id="o-17", duration_ms=12, cached=False)
