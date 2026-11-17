"""Build and inspect a workbook without keeping every cell in memory."""

from pathlib import Path
from tempfile import TemporaryDirectory

from openpyxl import Workbook, load_workbook
from openpyxl.cell import WriteOnlyCell
from openpyxl.styles import Font


def build_workbook(path: Path) -> None:
    book = Workbook(write_only=True)
    sheet = book.create_sheet("Orders")
    sheet.freeze_panes = "A2"
    bold = Font(bold=True)
    headers = []
    for label in ("order_id", "customer", "amount_cents"):
        cell = WriteOnlyCell(sheet, value=label)
        cell.font = bold
        headers.append(cell)
    sheet.append(headers)

    records = [("0007", "ACME, Inc.", 1250), ("0008", "=1+1", 2400)]
    for order_id, customer, amount in records:
        cells = []
        for text in (order_id, customer):
            cell = WriteOnlyCell(sheet, value=text)
            cell.data_type = "s"  # User text must stay text, even after '='.
            cells.append(cell)
        amount_cell = WriteOnlyCell(sheet, value=amount)
        amount_cell.number_format = "#,##0"
        sheet.append([*cells, amount_cell])
    book.save(path)


def main() -> None:
    with TemporaryDirectory() as folder:
        path = Path(folder) / "orders.xlsx"
        build_workbook(path)
        book = load_workbook(path, read_only=True, data_only=False)
        try:
            sheet = book["Orders"]
            for row in sheet.iter_rows(min_row=2):
                print(tuple(cell.value for cell in row))
                print(tuple(cell.data_type for cell in row))
        finally:
            book.close()


if __name__ == "__main__":
    main()
