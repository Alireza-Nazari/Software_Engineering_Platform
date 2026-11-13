import faulthandler
from threading import Thread

from bounded_buffer import BoundedBuffer


def main() -> None:
    faulthandler.dump_traceback_later(2, exit=True)
    buffer = BoundedBuffer(2)

    def consume() -> None:
        while True:
            buffer.get()

    worker = Thread(target=consume, name="consumer-1")
    worker.start()
    buffer.put(1)
    buffer.put(2)
    worker.join()


if __name__ == "__main__":
    main()
