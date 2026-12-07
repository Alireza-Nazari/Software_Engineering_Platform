from ipaddress import ip_network


def public_admin_rules(rules: list[tuple[str, int]]) -> list[str]:
    findings: list[str] = []
    for source, port in rules:
        if ip_network(source).prefixlen == 0 and port in {22, 3389}:
            findings.append(f"REVIEW {source} TCP/{port}")
    return findings


rules = [
    ("203.0.113.0/24", 22),
    ("0.0.0.0/0", 443),
    ("0.0.0.0/0", 3389),
    ("::/0", 22),
]
findings = public_admin_rules(rules)
for finding in findings:
    print(finding)
print(f"review_count={len(findings)}")
