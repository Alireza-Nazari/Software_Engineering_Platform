"""Create the lesson's reviewed French PO file beside this script."""

from pathlib import Path

PO = '''msgid ""
msgstr ""
"Project-Id-Version: receipt 1.0\\n"
"Language: fr\\n"
"MIME-Version: 1.0\\n"
"Content-Type: text/plain; charset=UTF-8\\n"
"Content-Transfer-Encoding: 8bit\\n"
"Plural-Forms: nplurals=2; plural=(n > 1);\\n"

msgid "Receipt"
msgstr "Reçu"

#, python-format
msgid "Total: %(amount)s"
msgstr "Total : %(amount)s"

#, python-format
msgid "%(count)s item"
msgid_plural "%(count)s items"
msgstr[0] "%(count)s article"
msgstr[1] "%(count)s articles"

msgctxt "button"
msgid "Open"
msgstr "Ouvrir"

msgctxt "status"
msgid "Open"
msgstr "Ouvert"

#, python-format
msgid "Issued: %(when)s"
msgstr "Émis : %(when)s"
'''


def main() -> None:
    destination = Path(__file__).resolve().parent / "locales/fr/LC_MESSAGES/receipt.po"
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(PO, encoding="utf-8")
    print("Wrote locales/fr/LC_MESSAGES/receipt.po")


if __name__ == "__main__":
    main()
