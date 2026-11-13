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
responses: list[bool] = []


def customer_request(customer: str) -> None:
    ready.wait()  # Both requests arrive before either tries to reserve.
    accepted = seats.try_reserve(customer)
    with seats.guard:
        responses.append(accepted)


workers = [Thread(target=customer_request, args=(name,))
           for name in ("Ada", "Lin")]
for worker in workers:
    worker.start()
for worker in workers:
    worker.join()

print("successful responses:", responses.count(True))
print("rejected responses:", responses.count(False))
print("accepted:", len(seats.accepted))
print("remaining:", seats.remaining)
assert sorted(responses) == [False, True]
assert len(seats.accepted) == 1
assert seats.remaining == 0
