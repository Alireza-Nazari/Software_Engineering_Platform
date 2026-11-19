"""Render a receipt without changing any process-wide language setting."""

import gettext
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
from zoneinfo import ZoneInfo

from babel.dates import format_datetime
from babel.numbers import format_currency, format_decimal


def load_translations(language: str) -> gettext.NullTranslations:
    if language == "en":
        return gettext.NullTranslations()
    if language != "fr":
        raise ValueError("unsupported language")
    return gettext.translation(
        "receipt",
        localedir=Path(__file__).resolve().parent / "locales",
        languages=[language],
        fallback=False,
    )


def render_receipt(
    translations: gettext.NullTranslations,
    locale_name: str,
    zone_name: str,
    count: int,
    amount: Decimal,
    currency: str,
    issued_at: datetime,
) -> str:
    if issued_at.utcoffset() is None:
        raise ValueError("issued_at must be aware")
    _ = translations.gettext
    ngettext = translations.ngettext
    item_template = ngettext("%(count)s item", "%(count)s items", count)
    count_text = format_decimal(count, locale=locale_name)
    amount_text = format_currency(amount, currency, locale=locale_name)
    when_text = format_datetime(
        issued_at, format="short", tzinfo=ZoneInfo(zone_name), locale=locale_name
    )
    return "\n".join(
        [
            _("Receipt"),
            item_template % {"count": count_text},
            _("Total: %(amount)s") % {"amount": amount_text},
            _("Issued: %(when)s") % {"when": when_text},
        ]
    )


def main() -> None:
    print(
        render_receipt(
            load_translations("fr"),
            "de_DE",
            "Europe/Berlin",
            2,
            Decimal("1234.50"),
            "EUR",
            datetime(2026, 11, 12, 14, 30, tzinfo=UTC),
        )
    )


if __name__ == "__main__":
    main()
