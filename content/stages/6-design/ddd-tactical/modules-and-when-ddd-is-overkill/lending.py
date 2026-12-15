"""Lending concepts and renewal rules for the lesson's in-memory example."""

from dataclasses import dataclass, replace


@dataclass(frozen=True)
class Loan:
    loan_id: str
    book_id: str
    renewals: int = 0
    on_hold: bool = False

    def __post_init__(self) -> None:
        if type(self.renewals) is not int:
            raise ValueError("renewals must be an integer")
        if not 0 <= self.renewals <= 2:
            raise ValueError("renewals must be between zero and two")

    def renew(self) -> "Loan":
        if self.on_hold:
            raise ValueError("another reader is waiting")
        if self.renewals == 2:
            raise ValueError("renewal limit reached")
        return replace(self, renewals=self.renewals + 1)
