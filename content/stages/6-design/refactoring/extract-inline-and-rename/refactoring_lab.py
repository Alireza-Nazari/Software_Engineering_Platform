"""Run with Python 3.13; compare four stages of one checkout refactoring."""


def checkout_original(price_cents: int, qty: int, member: bool) -> dict[str, int]:
    s = price_cents * qty
    f = 500
    if member or s >= 5000:
        f = 0
    t = s + f
    return {"total": t}


def checkout_named(price_cents: int, qty: int, member: bool) -> dict[str, int]:
    quantity = qty
    subtotal_cents = price_cents * quantity
    fee_cents = 500
    if member or subtotal_cents >= 5000:
        fee_cents = 0
    total_cents = subtotal_cents + fee_cents
    return {"total": total_cents}


def shipping_fee_cents(subtotal_cents: int, member: bool) -> int:
    qualifies_for_free_shipping = member or subtotal_cents >= 5000
    if qualifies_for_free_shipping:
        return 0
    return 500


def fee_for_order(subtotal_cents: int, member: bool) -> int:
    return shipping_fee_cents(subtotal_cents, member)


def checkout_extracted(price_cents: int, qty: int, member: bool) -> dict[str, int]:
    quantity = qty
    subtotal_cents = price_cents * quantity
    fee_cents = fee_for_order(subtotal_cents, member)
    total_cents = subtotal_cents + fee_cents
    result = {"total": total_cents}
    return result


def checkout_final(price_cents: int, qty: int, member: bool) -> dict[str, int]:
    quantity = qty
    subtotal_cents = price_cents * quantity
    fee_cents = shipping_fee_cents(subtotal_cents, member)
    total_cents = subtotal_cents + fee_cents
    return {"total": total_cents}


def verify() -> None:
    # The empty nonmember order deliberately preserves the original fee.
    cases = [
        (0, 0, False, 500),
        (0, 0, True, 0),
        (0, 1, False, 500),
        (0, 1, True, 0),
        (4999, 1, False, 5499),
        (4999, 1, True, 4999),
        (5000, 1, False, 5000),
        (5000, 1, True, 5000),
        (5001, 1, False, 5001),
        (5001, 1, True, 5001),
        (1200, 3, False, 4100),
        (1200, 3, True, 3600),
        (2500, 2, False, 5000),
        (2500, 2, True, 5000),
        (7000, 0, False, 500),
        (7000, 0, True, 0),
    ]
    versions = [checkout_original, checkout_named, checkout_extracted, checkout_final]
    for price, qty, member, expected_total in cases:
        for checkout in versions:
            receipt = checkout(price_cents=price, qty=qty, member=member)
            assert receipt == {"total": expected_total}
            assert type(receipt["total"]) is int
    first = checkout_final(price_cents=1200, qty=3, member=False)
    second = checkout_final(price_cents=1200, qty=3, member=False)
    assert first is not second
    first["total"] = -1
    assert second == {"total": 4100}
    print(f"Verified {len(cases)} checkout cases across {len(versions)} versions.")
    print(second)


if __name__ == "__main__":
    verify()
