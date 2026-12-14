from shipping import Checkout, FlatRate, FreeOver, PerKilogram, total_with


def check_contract() -> None:
    # Round up to whole kilograms, including the exact-boundary cases.
    per_kg = PerKilogram(150)
    assert per_kg.fee_cents(0, 0) == 0
    assert per_kg.fee_cents(1, 0) == 150
    assert per_kg.fee_cents(1000, 0) == 150
    assert per_kg.fee_cents(1001, 0) == 300

    # FreeOver is inclusive at the threshold and falls back below it.
    free = FreeOver(5000, per_kg)
    assert free.fee_cents(2500, 4999) == 450
    assert free.fee_cents(2500, 5000) == 0

    # Swapping the strategy changes the next total and nothing else.
    order = Checkout(4000, 2500, FlatRate(499))
    assert order.total_cents() == 4499
    order.shipping = per_kg
    assert order.total_cents() == 4450
    assert (order.subtotal_cents, order.weight_g) == (4000, 2500)

    # Two checkouts can share one stateless strategy without interfering.
    shared = FlatRate(499)
    first = Checkout(1000, 100, shared)
    second = Checkout(2000, 100, shared)
    assert (first.total_cents(), second.total_cents()) == (1499, 2499)
    assert (first.total_cents(), second.total_cents()) == (1499, 2499)

    # The function version agrees with the class version.
    assert total_with("flat", 2500, 4000) == 4499
    assert total_with("weight", 2500, 4000) == 4450
    try:
        total_with("drone", 2500, 4000)
    except KeyError:
        pass
    else:
        raise AssertionError("unknown strategy name was accepted")


if __name__ == "__main__":
    check_contract()
    print("contract ok")
