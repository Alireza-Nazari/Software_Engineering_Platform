"""Format unchanged typed values with explicit Babel locales."""

from datetime import UTC, date, datetime
from decimal import Decimal

from babel.dates import format_date, format_datetime
from babel.numbers import NumberFormatError, format_currency, format_decimal, parse_decimal


def main() -> None:
    amount = Decimal("1234.50")
    for locale_name in ("en_US", "de_DE"):
        print(locale_name, format_decimal(amount, locale=locale_name))
        print(ascii(format_currency(amount, "EUR", locale=locale_name)))
        print(format_date(date(2026, 11, 12), format="long", locale=locale_name))
    print(parse_decimal("1.234,50", locale="de_DE", strict=True))
    try:
        parse_decimal("1,23.45", locale="en_US", strict=True)
    except NumberFormatError:
        print("invalid grouping")
    instant = datetime(2026, 11, 12, 14, 30, tzinfo=UTC)
    print(format_datetime(instant, format="short", tzinfo=UTC, locale="de_DE"))
    print(amount)


if __name__ == "__main__":
    main()
