def write_label(
    products: dict[str, dict[str, str]], sku: str, text: str
) -> None:
    row = products.get(sku, {})
    products[sku] = {**row, "name": text, "display_name": text}


def read_label(
    row: dict[str, str], customer: str, cohort: set[str]
) -> tuple[str, str]:
    if customer in cohort:
        return "candidate", row["display_name"]
    return "old", row["name"]


def main() -> None:
    products = {"M1": {"name": "Travel mug", "color": "blue"}}
    cohort: set[str] = set()
    write_label(products, "M1", "Travel mug")
    route, text = read_label(products["M1"], "trial-shop", cohort)
    print("before:", route, text)

    cohort.add("trial-shop")
    write_label(products, "M1", "Large travel mug")
    for customer in ("trial-shop", "regular-shop"):
        route, text = read_label(products["M1"], customer, cohort)
        assert text == "Large travel mug"
        print(customer + ":", route, text)

    cohort.clear()
    route, text = read_label(products["M1"], "trial-shop", cohort)
    assert route == "old" and text == "Large travel mug"
    print("after rollback:", route, text)
    write_label(products, "M1", "Cup")
    route, text = read_label(products["M1"], "trial-shop", cohort)
    assert text == products["M1"]["display_name"] == "Cup"
    print("next update:", route, text)
    assert products["M1"]["color"] == "blue"
    print("other field retained:", products["M1"]["color"])
    print("drill: passed")


if __name__ == "__main__":
    main()
