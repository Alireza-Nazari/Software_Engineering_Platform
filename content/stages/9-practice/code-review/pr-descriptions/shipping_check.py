def shipping(subtotal_cents: int) -> int:
    return 0 if subtotal_cents >= 5000 else 500


def main() -> None:
    cases = ((4999, 500), (5000, 0), (5001, 0))
    for subtotal, expected in cases:
        actual = shipping(subtotal)
        assert actual == expected, (subtotal, expected, actual)
        print(f"PASS subtotal={subtotal} shipping={actual}")
    print("3 boundary checks passed")


if __name__ == "__main__":
    main()
