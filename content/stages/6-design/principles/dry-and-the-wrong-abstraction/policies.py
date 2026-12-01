def refund_allowed(age_days: int, *, receipt: bool, defective: bool) -> bool:
    return receipt and (defective or age_days <= 30)


def trial_active(age_days: int) -> bool:
    return age_days < 14


def web_refund(age_days: int, *, receipt: bool, defective: bool) -> str:
    allowed = refund_allowed(age_days, receipt=receipt, defective=defective)
    return "eligible" if allowed else "contact support"


def support_refund(age_days: int, *, receipt: bool, defective: bool) -> str:
    allowed = refund_allowed(age_days, receipt=receipt, defective=defective)
    return "approve" if allowed else "review"


def batch_refunds(cases: list[tuple[int, bool, bool]]) -> list[bool]:
    return [
        refund_allowed(day, receipt=receipt, defective=defective)
        for day, receipt, defective in cases
    ]


def main() -> None:
    checks = [
        (0, True, False, True),
        (30, True, False, True),
        (31, True, False, False),
        (40, True, True, True),
        (40, False, True, False),
        (0, False, False, False),
        (30, False, True, False),
    ]
    for day, receipt, defective, expected in checks:
        assert refund_allowed(day, receipt=receipt, defective=defective) == expected
        assert web_refund(day, receipt=receipt, defective=defective) == (
            "eligible" if expected else "contact support"
        )
        assert support_refund(day, receipt=receipt, defective=defective) == (
            "approve" if expected else "review"
        )
    assert batch_refunds([(d, r, f) for d, r, f, _ in checks]) == [
        expected for _, _, _, expected in checks
    ]
    assert [trial_active(day) for day in (0, 13, 14, 30)] == [True, True, False, False]
    print("refund cases checked:", len(checks))
    print(web_refund(30, receipt=True, defective=False))
    print(support_refund(40, receipt=False, defective=True))
    print(batch_refunds([(30, True, False), (31, True, False), (40, True, True)]))
    print("trial at day 14:", trial_active(14))


if __name__ == "__main__":
    main()
