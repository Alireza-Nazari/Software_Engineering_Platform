"""Run with python3 -B library_demo.py; requires only the standard library."""

from catalog import rename_title
from lending import Loan


def main() -> None:
    titles = {"book-7": "River Atls"}
    loan = Loan("loan-4", "book-7")
    rename_title(titles, "book-7", "River Atlas")
    loan = loan.renew()
    loan = loan.renew()
    print(titles[loan.book_id])
    print(f"renewals: {loan.renewals}")
    try:
        loan = loan.renew()
    except ValueError as error:
        print(f"rejected: {error}")
    print(f"still: {loan.renewals}")


if __name__ == "__main__":
    main()
