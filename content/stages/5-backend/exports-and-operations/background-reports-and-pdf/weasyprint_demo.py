"""Render trusted HTML in memory with WeasyPrint 69.0."""

from html import escape
from typing import NoReturn

from weasyprint import HTML  # type: ignore[import-untyped]
from weasyprint.urls import FatalURLFetchingError, URLFetcher  # type: ignore[import-untyped]


class NoResources(URLFetcher):  # type: ignore[misc]
    def fetch(self, url: str, headers: dict[str, str] | None = None) -> NoReturn:
        raise FatalURLFetchingError("External resources are disabled")


def render_html_pdf(customer: str) -> bytes:
    # Customer text goes into an HTML text node, never into CSS or a URL.
    markup = """<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Sales report</title>
<style>@page { size: A4; margin: 20mm; }
body { font-family: sans-serif; } h1 { font-size: 18pt; }</style>
<h1>Sales report</h1><p>Customer: CUSTOMER</p>
<p>Orders: 2</p><p>Total: USD 21.25</p></html>"""
    markup = markup.replace("CUSTOMER", escape(customer))
    pdf: bytes = HTML(string=markup, url_fetcher=NoResources()).write_pdf()
    return pdf


if __name__ == "__main__":
    pdf = render_html_pdf("Ada & Co")
    print("PDF header:", pdf.startswith(b"%PDF-"))
    print("PDF trailer:", pdf.rstrip().endswith(b"%%EOF"))
