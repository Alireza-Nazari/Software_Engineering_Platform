import logging

import structlog
from structlog.typing import FilteringBoundLogger

structlog.configure(
    # BUG: the first processor returns text, but the second needs a dictionary.
    processors=[
        structlog.processors.JSONRenderer(sort_keys=True),
        structlog.processors.add_log_level,
    ],
    wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
    logger_factory=structlog.PrintLoggerFactory(),
)
broken: FilteringBoundLogger = structlog.get_logger()
try:
    broken.info("order_completed", duration_ms=12)
except TypeError as error:
    print(type(error).__name__, error)

structlog.configure(
    processors=[
        structlog.processors.add_log_level,
        structlog.processors.JSONRenderer(sort_keys=True, allow_nan=False),
    ],
)
fixed: FilteringBoundLogger = structlog.get_logger()
fixed.info("order_completed", duration_ms=12)
