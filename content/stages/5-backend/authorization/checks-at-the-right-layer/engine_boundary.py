from collections.abc import Callable


def protected_write(query: Callable[[], object], writes: list[str]) -> None:
    try:
        decision = query()
    except TimeoutError as exc:
        raise RuntimeError("policy unavailable") from exc
    if decision is not True:
        raise PermissionError("denied")
    writes.append("saved")


def simulated_engine(mode: str) -> object:
    if mode == "timeout":
        raise TimeoutError
    return {"allow": True, "deny": False, "malformed": "false"}.get(mode)


for mode in ("allow", "deny", "malformed", "missing", "timeout"):
    writes: list[str] = []

    def query() -> object:
        return simulated_engine(mode)

    try:
        protected_write(query, writes)
        result = "allowed"
    except PermissionError:
        result = "denied"
    except RuntimeError:
        result = "unavailable"
    print(mode, result, writes)
