from dataclasses import dataclass
from typing import Protocol

from entities import ReservationError, Stock


class StockStore(Protocol):
    def get(self, sku: str) -> Stock | None:
        raise NotImplementedError

    def save(self, stock: Stock) -> None:
        raise NotImplementedError


@dataclass(frozen=True)
class ReserveRequest:
    sku: str
    quantity: int


@dataclass(frozen=True)
class ReserveResult:
    sku: str
    remaining: int


class ReserveStock:
    def __init__(self, store: StockStore) -> None:
        self.store = store

    def execute(self, request: ReserveRequest) -> ReserveResult:
        current = self.store.get(request.sku)
        if current is None:
            raise ReservationError("unknown product")
        updated = current.reserve(request.quantity)
        self.store.save(updated)
        return ReserveResult(updated.sku, updated.available)
