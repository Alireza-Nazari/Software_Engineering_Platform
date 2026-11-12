CAPABILITIES: dict[str, frozenset[str]] = {
    "grpcweb": frozenset({"unary"}),
    "grpcwebtext": frozenset({"unary", "server"}),
}

def supports(wire_mode: str, rpc_kind: str) -> bool:
    return rpc_kind in CAPABILITIES.get(wire_mode, frozenset())

proposals = [
    ("stock lookup", "grpcweb", "unary"),
    ("stock feed", "grpcwebtext", "server"),
    ("live chat", "grpcwebtext", "bidi"),
]
for name, wire_mode, rpc_kind in proposals:
    verdict = "candidate" if supports(wire_mode, rpc_kind) else "redesign"
    print(f"{name}: {verdict}")
