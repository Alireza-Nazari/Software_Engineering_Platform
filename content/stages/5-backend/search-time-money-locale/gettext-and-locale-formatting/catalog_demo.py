"""Read the compiled catalog and diagnose a lookup performed too late."""

import gettext
from pathlib import Path


def main() -> None:
    translations = gettext.translation(
        "receipt",
        localedir=Path(__file__).resolve().parent / "locales",
        languages=["fr"],
        fallback=False,
    )
    _ = translations.gettext
    ngettext = translations.ngettext
    pgettext = translations.pgettext
    print(_("Receipt"))
    for count in (0, 1, 2):
        template = ngettext("%(count)s item", "%(count)s items", count)
        print(template % {"count": count})
    print(pgettext("button", "Open"))
    print(pgettext("status", "Open"))
    amount = "18,50 EUR"
    print("bad:", _(f"Total: {amount}"))  # Intentional bug: unstable message ID.
    print("good:", _("Total: %(amount)s") % {"amount": amount})


if __name__ == "__main__":
    main()
