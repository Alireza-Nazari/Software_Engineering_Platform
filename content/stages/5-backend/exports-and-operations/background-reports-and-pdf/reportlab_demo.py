"""Render a small report in memory; run with Python 3.13 and ReportLab 5.0.0."""

from io import BytesIO

from reportlab.lib.pagesizes import A4  # type: ignore[import-untyped]
from reportlab.pdfgen.canvas import Canvas  # type: ignore[import-untyped]


def render_pdf(amounts: tuple[int, ...]) -> bytes:
    buffer = BytesIO()
    canvas = Canvas(buffer, pagesize=A4, invariant=1)
    canvas.setTitle("Sales report")
    canvas.setFont("Helvetica", 12)
    canvas.drawString(72, 780, "Sales report")
    total = sum(amounts)
    canvas.drawString(72, 756, f"Orders: {len(amounts)}")
    canvas.drawString(72, 732, f"Total: USD {total // 100}.{total % 100:02d}")
    canvas.showPage()
    canvas.save()  # Finalize the document before reading its bytes.
    return buffer.getvalue()


if __name__ == "__main__":
    pdf = render_pdf((1250, 875))
    print("PDF header:", pdf.startswith(b"%PDF-"))
    print("PDF trailer:", pdf.rstrip().endswith(b"%%EOF"))
