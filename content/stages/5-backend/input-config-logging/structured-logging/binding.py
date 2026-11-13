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
base: FilteringBoundLogger = structlog.get_logger().bind(service="checkout")
order = base.bind(order_id="o-17")
order.info("order_started")
order.info("order_completed", duration_ms=12)
base.info("worker_ready")
