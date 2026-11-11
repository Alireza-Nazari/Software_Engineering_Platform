import json
import logging
import sys


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        event: dict[str, object] = {
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        for key in ("event", "batch_id", "row", "accepted", "skipped"):
            if key in record.__dict__:
                event[key] = record.__dict__[key]
        return json.dumps(event, sort_keys=True)


logger = logging.getLogger("lesson.importer")


def import_rows(rows: list[str], batch_id: str) -> list[int]:
    values: list[int] = []
    skipped = 0
    for row_number, raw in enumerate(rows, start=1):
        try:
            value = int(raw)
            if value < 0:
                raise ValueError("negative value")
        except ValueError:
            skipped += 1
            logger.warning("Skipped invalid row", extra={
                "event": "row_skipped", "batch_id": batch_id, "row": row_number,
            })
        else:
            values.append(value)
    logger.info("Import finished", extra={
        "event": "batch_finished", "batch_id": batch_id,
        "accepted": len(values), "skipped": skipped,
    })
    return values


def main() -> None:
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())
    logging.basicConfig(level=logging.INFO, handlers=[handler], force=True)
    import_rows(["8", "invalid", "13"], "B7")


if __name__ == "__main__":
    main()
