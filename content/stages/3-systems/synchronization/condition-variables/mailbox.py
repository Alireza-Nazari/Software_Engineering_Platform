from threading import Condition, Lock, Thread

class Mailbox:
    def __init__(self) -> None:
        self.changed = Condition(Lock())
        self.slot: str | None = None
        self.closed = False

    def put(self, message: str) -> None:
        with self.changed:
            while self.slot is not None and not self.closed:
                self.changed.wait()
            if self.closed:
                raise RuntimeError("mailbox closed")
            self.slot = message
            self.changed.notify_all()

    def get(self) -> str | None:
        with self.changed:
            while self.slot is None and not self.closed:
                self.changed.wait()
            if self.slot is None:
                return None
            message = self.slot
            self.slot = None
            self.changed.notify_all()
            return message

    def close(self) -> None:
        with self.changed:
            self.closed = True
            self.changed.notify_all()

mailbox = Mailbox()
received: list[str] = []

def consume() -> None:
    while True:
        message = mailbox.get()
        if message is None:
            return
        received.append(message.upper())

worker = Thread(target=consume)
worker.start()
for message in ("alpha", "beta", "gamma"):
    mailbox.put(message)
mailbox.close()
worker.join()
print(received)
print(mailbox.get())
try:
    mailbox.put("late")
except RuntimeError as error:
    print(error)
