from threading import Event, Thread

ready = Event()
stop = Event()


def monitor() -> None:
    ready.set()
    stop.wait()  # Wait for a request rather than repeatedly checking a flag.
    print("worker cleaned up")


worker = Thread(target=monitor, name="monitor", daemon=False)
worker.start()
ready.wait()
stop.set()
worker.join()
print("worker alive:", worker.is_alive())
