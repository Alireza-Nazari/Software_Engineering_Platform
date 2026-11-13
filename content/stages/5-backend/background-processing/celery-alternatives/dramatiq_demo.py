"""A Dramatiq actor run by an in-process worker; no server required."""

import json

import dramatiq
from dramatiq import Worker
from dramatiq.brokers.stub import StubBroker
from dramatiq.results import Results
from dramatiq.results.backends import StubBackend

broker = StubBroker()
broker.add_middleware(Results(backend=StubBackend()))  # type: ignore[no-untyped-call]
dramatiq.set_broker(broker)


@dramatiq.actor(store_results=True)
def export_name(report_id: int) -> str:
    return f"report-{report_id}.csv"


def main() -> None:
    worker = Worker(broker, worker_timeout=100)
    worker.start()
    try:
        message = export_name.send(42)
        print("queued:", broker.queues["default"].qsize())
        wire = message.asdict()
        del wire["message_id"], wire["message_timestamp"]
        print("message:", json.dumps(wire, sort_keys=True))
        broker.join(export_name.queue_name)
        worker.join()
        print("result:", message.get_result(block=True, timeout=5000))
    finally:
        worker.stop()
        broker.close()


if __name__ == "__main__":
    main()
