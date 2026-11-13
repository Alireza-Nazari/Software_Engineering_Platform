from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
import faulthandler
from threading import Lock


class Ledger:
    def __init__(self, balances: dict[int, int]) -> None:
        if any(balance < 0 for balance in balances.values()):
            raise ValueError("negative balance")
        self._balances = dict(balances)
        self._locks = {account: Lock() for account in balances}

    def transfer(self, source: int, destination: int, amount: int) -> None:
        if amount <= 0:
            raise ValueError("amount must be positive")
        if source not in self._locks or destination not in self._locks:
            raise KeyError("unknown account")
        if source == destination:
            return
        first, second = sorted((source, destination))
        with self._locks[first]:
            with self._locks[second]:
                if self._balances[source] < amount:
                    raise ValueError("insufficient balance")
                debit = self._balances[source] - amount
                credit = self._balances[destination] + amount
                self._balances[source] = debit
                self._balances[destination] = credit

    def snapshot(self) -> dict[int, int]:
        with ExitStack() as stack:
            for account in sorted(self._locks):
                stack.enter_context(self._locks[account])
            return dict(self._balances)


def main() -> None:
    ledger = Ledger({10: 1000, 20: 1000})

    def move(source: int, destination: int) -> None:
        for _ in range(100):
            ledger.transfer(source, destination, 1)

    faulthandler.dump_traceback_later(5, repeat=True)
    try:
        with ThreadPoolExecutor(max_workers=2) as pool:
            forward = pool.submit(move, 10, 20)
            backward = pool.submit(move, 20, 10)
            forward.result()
            backward.result()
        balances = ledger.snapshot()
        print(balances)
        print("total:", sum(balances.values()))
    finally:
        faulthandler.cancel_dump_traceback_later()


if __name__ == "__main__":
    main()
