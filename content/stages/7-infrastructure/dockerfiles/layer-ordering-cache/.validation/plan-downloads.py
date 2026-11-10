def installation_work(
    step_hit: bool, wanted: set[str], available: set[str]
) -> tuple[str, list[str]]:
    if step_hit:
        return "skipped", []
    return "executed", sorted(wanted - available)
