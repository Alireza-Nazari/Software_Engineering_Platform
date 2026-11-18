"""A bounded, USD-only decimal-text API contract (checked on CPython 3.13.1 and 3.14.6)."""

import json
import re
from decimal import Decimal, localcontext


def to_minor(text: str, currency: str) -> int:
    if currency != "USD":
        raise ValueError("unsupported currency")
    if len(text) > 13 or re.fullmatch(r"-?[0-9]{1,9}(?:\.[0-9]{1,2})?", text) is None:
        raise ValueError("expected a bounded decimal price with at most two places")
    with localcontext() as ctx:
        ctx.prec = 16  # At most 11 result digits, including the two minor-unit digits.
        return int(Decimal(text) * 100)


if __name__ == "__main__":
    request = json.loads('{"amount":"12.99","currency":"USD"}')
    amount = request["amount"]
    currency = request["currency"]
    if not isinstance(amount, str) or not isinstance(currency, str):
        raise ValueError("amount and currency must be strings")
    stored = {"amount_minor": to_minor(amount, currency), "currency": currency}
    print(json.dumps(stored, sort_keys=True))
    for text in ("0.29", "-0.01", "12.999", "NaN"):
        try:
            print(text, to_minor(text, "USD"))
        except ValueError:
            print(text, "rejected")
