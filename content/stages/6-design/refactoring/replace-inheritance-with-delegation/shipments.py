"""Shipment pricing after Replace Subclass with Delegate.

Run from the repository root:
    python3 -B content/stages/6-design/refactoring/replace-inheritance-with-delegation/shipments.py
"""


class StandardService:
    """Pricing and speed rules for the standard service."""

    def cost_cents(self, base_cents: int) -> int:
        return base_cents

    def delivery_days(self) -> int:
        return 5


class ExpressService:
    """Pricing and speed rules for the express service."""

    def cost_cents(self, base_cents: int) -> int:
        return 2 * base_cents + 300

    def delivery_days(self) -> int:
        return 1


class Shipment:
    def __init__(self, weight_kg: int, express: bool = False) -> None:
        self.weight_kg = weight_kg
        self._service = ExpressService() if express else StandardService()

    def base_cents(self) -> int:
        return 400 + 50 * self.weight_kg

    def cost_cents(self) -> int:
        return self._service.cost_cents(self.base_cents())

    def delivery_days(self) -> int:
        return self._service.delivery_days()

    def upgrade_to_express(self) -> None:
        self._service = ExpressService()


if __name__ == "__main__":
    parcel = Shipment(3)
    print("standard:", parcel.cost_cents(), parcel.delivery_days())
    parcel.upgrade_to_express()
    print("upgraded:", parcel.cost_cents(), parcel.delivery_days())
