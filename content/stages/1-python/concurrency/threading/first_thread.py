from threading import Thread


def prepare(label: str) -> None:
    print(f"prepared {label}")


worker = Thread(target=prepare, args=("report",), name="report-worker")
worker.start()
worker.join()
print("ready to send")
