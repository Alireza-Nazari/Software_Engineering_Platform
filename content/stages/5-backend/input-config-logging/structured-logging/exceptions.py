import io
import json
import logging
from datetime import datetime

import structlog
from structlog.typing import FilteringBoundLogger, Processor


def emit(processors: list[Processor]) -> dict[str, object]:
    buffer = io.StringIO()
    structlog.configure(
        processors=processors,
        wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
        logger_factory=structlog.PrintLoggerFactory(file=buffer),
    )
    log: FilteringBoundLogger = structlog.get_logger()
    try:
        1 / 0
    except ZeroDivisionError:
        log.exception("order_failed", created=datetime(2026, 1, 1))
    record: dict[str, object] = json.loads(buffer.getvalue())
    return record


render = structlog.processors.JSONRenderer(sort_keys=True)
without = emit([structlog.processors.add_log_level, render])
print(without)

with_tb = emit(
    [
        structlog.processors.add_log_level,
        structlog.processors.format_exc_info,
        render,
    ]
)
print(sorted(with_tb))
print(str(with_tb["exception"]).splitlines()[-1])
