from graphlib import CycleError, TopologicalSorter

GRANTS: dict[str, frozenset[str]] = {
    "viewer": frozenset({"ticket:read"}),
    "agent": frozenset({"ticket:close"}),
    "lead": frozenset({"ticket:assign"}),
}
INHERITS: dict[str, frozenset[str]] = {
    "viewer": frozenset(),
    "agent": frozenset({"viewer"}),
    "lead": frozenset({"agent"}),
}

def validate_policy(
    grants: dict[str, frozenset[str]],
    inherits: dict[str, frozenset[str]],
) -> None:
    if grants.keys() != inherits.keys():
        raise ValueError("every role needs an inheritance entry")
    for inherited_roles in inherits.values():
        if not inherited_roles.issubset(grants):
            raise ValueError("inheritance references an unknown role")
    try:
        tuple(TopologicalSorter(inherits).static_order())
    except CycleError as error:
        raise ValueError("role hierarchy contains a cycle") from error

def effective_permissions(
    assigned: set[str],
    grants: dict[str, frozenset[str]],
    inherits: dict[str, frozenset[str]],
) -> set[str]:
    validate_policy(grants, inherits)
    pending = list(assigned)
    visited: set[str] = set()
    permissions: set[str] = set()
    while pending:
        role = pending.pop()
        if role in visited or role not in grants:
            continue
        visited.add(role)
        permissions.update(grants[role])
        pending.extend(inherits[role])
    return permissions

print(sorted(effective_permissions({"lead"}, GRANTS, INHERITS)))
print(sorted(effective_permissions({"viewer"}, GRANTS, INHERITS)))
print(sorted(effective_permissions({"unknown"}, GRANTS, INHERITS)))
broken = {**INHERITS, "viewer": frozenset({"lead"})}
try:
    effective_permissions({"lead"}, GRANTS, broken)
except ValueError as error:
    print("Rejected:", error)
