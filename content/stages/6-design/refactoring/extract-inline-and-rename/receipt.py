"""Run with CPython 3.13.1: compare the original receipt with its refactored form.

Inputs are nonnegative integer prices in cents and a Boolean membership flag.
The original policy checks shipping against the subtotal AFTER the discount.
"""


def receipt_before(prices: list[int], member: bool) -> str:
    n = sum(prices)
    d = n // 10 if member and n >= 5000 else 0
    s = 300 if n - d < 5000 else 0
    result = f"Total: {n - d + s} cents"
    return result


def discount_cents(subtotal_cents: int, member: bool) -> int:
    return subtotal_cents // 10 if member and subtotal_cents >= 5000 else 0


def receipt(prices: list[int], member: bool) -> str:
    subtotal_cents = sum(prices)
    discounted_subtotal_cents = subtotal_cents - discount_cents(subtotal_cents, member)
    shipping_cents = 300 if discounted_subtotal_cents < 5000 else 0
    return f"Total: {discounted_subtotal_cents + shipping_cents} cents"


def check_receipts() -> None:
    cases: list[tuple[list[int], bool, int]] = [
        ([], False, 300),
        ([], True, 300),
        ([4200], False, 4500),
        ([4200], True, 4500),
        ([4999], False, 5299),
        ([4999], True, 5299),
        ([5000], False, 5000),
        ([5000], True, 4800),
        ([5001], False, 5001),
        ([5001], True, 4801),
        ([2500, 3500], False, 6000),
        ([2500, 3500], True, 5400),
    ]
    for prices, member, expected_cents in cases:
        original_prices = prices.copy()
        expected = f"Total: {expected_cents} cents"
        assert receipt_before(prices=prices, member=member) == expected
        assert prices == original_prices
        assert receipt(prices=prices, member=member) == expected
        assert prices == original_prices
    print(f"{len(cases)} receipt cases passed")


if __name__ == "__main__":
    check_receipts()
