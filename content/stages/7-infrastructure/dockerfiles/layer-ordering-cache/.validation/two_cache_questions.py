def installation_work(
    step_hit: bool, wanted: set[str], available: set[str]
) -> tuple[str, list[str]]:
    if step_hit:
        return "skipped", []
    return "executed", sorted(wanted - available)

wanted = {"parser-2", "logger-1"}
for label, hit, cached in [
    ("same inputs", True, set()),
    ("changed dependencies", False, {"parser-1", "logger-1"}),
    ("fresh builder", False, set()),
]:
    state, downloads = installation_work(hit, wanted, cached)
    print(f"{label}: {state}; downloads={downloads}")
