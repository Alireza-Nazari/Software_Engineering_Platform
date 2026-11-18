"""Submit a composed workflow from a client, with a real worker running."""

from celery import chain, chord, group

from workflows import add_fee, make_report, subtotal


def main() -> None:
    header = group(
        chain(subtotal.s(rows), add_fee.s(2))
        for rows in ([3, 4], [5, 6])
    )
    result = chord(header, make_report.s("daily")).apply_async()
    report = result.get(timeout=30)
    assert report == "daily: 22"
    print(report)


if __name__ == "__main__":
    main()
