"""Keep the seat check and reservation inside one shared lock."""

from threading import Barrier, Lock, Thread


class Seats:
    def __init__(self, count: int) -> None:
        self.remaining = count
        self.accepted: list[str] = []
        self.guard = Lock()

    def try_reserve(self, customer: str) -> bool:
        with self.guard:
            if self.remaining == 0:
                return False
            self.remaining -= 1
            self.accepted.append(customer)
            return True


seats = Seats(1)
ready = Barrier(2)
responses: dict[str, bool] = {}


def customer_request(customer: str) -> None:
    ready.wait()  # Both requests arrive before either tries to reserve.
    responses[customer] = seats.try_reserve(customer)


workers = [Thread(target=customer_request, args=(name,))
           for name in ("Ada", "Lin")]
for worker in workers:
    worker.start()
for worker in workers:
    worker.join()

print("successful responses:", list(responses.values()).count(True))
print("rejected responses:", list(responses.values()).count(False))
print("accepted:", len(seats.accepted))
print("remaining:", seats.remaining)
assert sorted(responses.values()) == [False, True]
assert len(seats.accepted) == 1
assert seats.remaining == 0
