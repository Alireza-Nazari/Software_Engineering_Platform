def parse_count(text: str) -> int:
    return int(text)

def receipt_total(count_text: str) -> int:
    return parse_count(count_text) * 12

print(receipt_total("4"))
print(receipt_total("0"))
