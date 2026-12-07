"""Run the lesson's delivery-fee checks with Python 3.13."""


def shipping_fee(subtotal_cents: int, express: bool) -> int:
    """Return integer cents; reject negative subtotals."""
    if subtotal_cents < 0:
        raise ValueError("negative subtotal")
    base = 0 if subtotal_cents >= 5000 else 500
    surcharge = 900 if express else 0
    return base + surcharge


def checkout_total(subtotal_cents: int, express: bool) -> int:
    return subtotal_cents + shipping_fee(subtotal_cents, express)


def main() -> None:
    cases: list[tuple[int, bool, int]] = [
        (0, False, 500), (0, True, 1400),
        (4999, False, 500), (4999, True, 1400),
        (5000, False, 0), (5000, True, 900),
        (5001, False, 0), (5001, True, 900),
    ]
    for subtotal, express, expected_fee in cases:
        assert shipping_fee(subtotal, express) == expected_fee
        assert checkout_total(subtotal, express) == subtotal + expected_fee

    for express in (False, True):
        try:
            checkout_total(-1, express)
        except ValueError as error:
            assert str(error) == "negative subtotal"
        else:
            raise AssertionError("negative subtotal accepted")

    print("8 fee and total cases passed; 2 invalid cases rejected")
    print("express total:", checkout_total(5000, True))


if __name__ == "__main__":
    main()
