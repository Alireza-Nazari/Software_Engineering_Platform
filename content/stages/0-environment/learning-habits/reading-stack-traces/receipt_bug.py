def parse_count(text: str) -> int:
    return int(text)

def receipt_total(count_text: str) -> int:
    labeled = count_text + " seats"
    return parse_count(labeled) * 12

print(receipt_total("4"))
