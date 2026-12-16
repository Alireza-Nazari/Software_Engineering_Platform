"""Review a C4 container-view inventory without running its applications."""

type Element = tuple[str, str]  # Element type, technology.
type Relationship = tuple[str, str, str, str]  # Source, target, purpose, protocol.


def review(
    elements: dict[str, Element], relationships: list[Relationship]
) -> list[str]:
    """Check container-view labels, not context views or architectural correctness."""
    findings: list[str] = []
    for name, (kind, technology) in elements.items():
        if kind == "container" and not technology.strip():
            findings.append(f"{name}: missing technology")
    for source, target, purpose, protocol in relationships:
        if source not in elements or target not in elements:
            findings.append(f"{source} -> {target}: unknown endpoint")
            continue
        if not purpose.strip():
            findings.append(f"{source} -> {target}: missing purpose")
        # A human interaction in either direction needs no network protocol.
        software_only = all(elements[name][0] != "person" for name in (source, target))
        if software_only and not protocol.strip():
            findings.append(f"{source} -> {target}: missing protocol")
    return findings


def main() -> None:
    elements: dict[str, Element] = {
        "Member": ("person", ""),
        "Booking UI": ("container", "TypeScript"),
        "Booking API": ("container", "Python 3.13"),
        "Reservations": ("container", "PostgreSQL"),
        "Email service": ("system", ""),
    }
    relationships: list[Relationship] = [
        ("Member", "Booking UI", "Chooses a room", ""),
        ("Booking UI", "Booking API", "Requests a reservation", "HTTPS/JSON"),
        ("Booking API", "Reservations", "Stores reservation", "PostgreSQL/TLS"),
        ("Booking API", "Email service", "Requests confirmation email", "HTTPS/JSON"),
    ]
    broken = list(relationships)
    broken[2] = ("Booking API", "Reservations", "Stores reservation", "")
    print("Before repair:")
    broken_findings = review(elements, broken)
    assert broken_findings == ["Booking API -> Reservations: missing protocol"]
    for finding in broken_findings:
        print(finding)
    print("After repair:")
    findings = review(elements, relationships)
    print("\n".join(findings) if findings else "0 findings")
    assert not findings
    print("Human review: confirm boundaries and actual dependencies.")


if __name__ == "__main__":
    main()
