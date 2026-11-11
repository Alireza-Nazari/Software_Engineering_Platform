"""Run a release-readiness demonstration with fictional evidence."""


def blockers(required: tuple[str, ...], evidence: dict[str, bool]) -> list[str]:
    return [name for name in required if not evidence.get(name, False)]


def main() -> None:
    required = ("acceptance", "access", "monitoring", "recovery")
    evidence = {"acceptance": True, "access": True,
                "monitoring": True, "recovery": False}
    print("Buggy approval:", any(evidence.values()))
    failed = blockers(required, evidence)
    print("Decision:", "HOLD" if failed else "READY")
    print("Blockers:", ", ".join(failed))


if __name__ == "__main__":
    main()
