"""Compare the original dispatch contract with an extracted implementation."""


class LegacyDispatch:
    def __init__(self, recipient: str, weight_g: int, rate_cents: int) -> None:
        if weight_g < 0:
            raise ValueError("weight must be nonnegative")
        if rate_cents < 0:
            raise ValueError("rate must be nonnegative")
        self.recipient = recipient
        self._weight_g = weight_g
        self._rate_cents = rate_cents

    def delivery_cents(self) -> int:
        blocks = (self._weight_g + 99) // 100
        return blocks * self._rate_cents

    def reweigh(self, weight_g: int) -> None:
        if weight_g < 0:
            raise ValueError("weight must be nonnegative")
        self._weight_g = weight_g

    def label(self) -> str:
        return f"To: {self.recipient} | {self.delivery_cents()} cents"


class Parcel:
    def __init__(self, weight_g: int, rate_cents: int) -> None:
        if weight_g < 0:
            raise ValueError("weight must be nonnegative")
        if rate_cents < 0:
            raise ValueError("rate must be nonnegative")
        self._weight_g = weight_g
        self._rate_cents = rate_cents

    def block_count(self) -> int:
        return (self._weight_g + 99) // 100

    def cost_cents(self) -> int:
        return self.block_count() * self._rate_cents

    def reweigh(self, weight_g: int) -> None:
        if weight_g < 0:
            raise ValueError("weight must be nonnegative")
        self._weight_g = weight_g


class Dispatch:
    def __init__(self, recipient: str, weight_g: int, rate_cents: int) -> None:
        self.recipient = recipient
        self._parcel = Parcel(weight_g, rate_cents)

    def delivery_cents(self) -> int:
        return self._parcel.cost_cents()

    def reweigh(self, weight_g: int) -> None:
        self._parcel.reweigh(weight_g)

    def label(self) -> str:
        return f"To: {self.recipient} | {self.delivery_cents()} cents"


if __name__ == "__main__":
    before = LegacyDispatch("Mina", 250, 35)
    after = Dispatch("Mina", 250, 35)
    print("before:", before.label())
    print("after:", after.label())
    for weight in (0, 100, 101, 400):
        before.reweigh(weight)
        after.reweigh(weight)
        assert before.label() == after.label()
        print("weight:", weight, "cents:", after.delivery_cents())
