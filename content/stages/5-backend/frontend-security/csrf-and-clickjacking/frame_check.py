from urllib.parse import urlsplit


def origin_of(url: str) -> str:
    u = urlsplit(url)
    return f"{u.scheme}://{u.netloc}"


def may_frame(page_origin: str, ancestors: list[str], csp: str | None, xfo: str | None) -> bool:
    """ancestors lists every parent, nearest first, as full URLs."""
    if csp is not None and "frame-ancestors" in csp:
        sources = csp.split("frame-ancestors", 1)[1].split(";")[0].split()
        if "'none'" in sources:
            return False
        allowed = {page_origin if s == "'self'" else s for s in sources}
        return all(origin_of(a) in allowed for a in ancestors)
    if xfo is not None:
        value = xfo.strip().upper()
        if value == "DENY":
            return False
        if value == "SAMEORIGIN":
            return all(origin_of(a) == page_origin for a in ancestors)
    return True


bank = "https://bank.example"
evil = ["https://evil.example/trap.html"]
print(may_frame(bank, evil, None, None))
print(may_frame(bank, evil, None, "DENY"))
print(may_frame(bank, [bank + "/home"], None, "SAMEORIGIN"))
print(may_frame(bank, [bank + "/home", "https://evil.example/"], None, "SAMEORIGIN"))
print(may_frame(bank, evil, "frame-ancestors 'self' https://partner.example", "DENY"))
print(may_frame(bank, ["https://partner.example/x"], "frame-ancestors 'self' https://partner.example", "DENY"))
