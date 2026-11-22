from first_form import SeatForm


if __name__ == "__main__":
    cases = [
        ("initial only", SeatForm(initial={"seats": 2})),
        ("empty + initial", SeatForm({}, initial={"seats": 2})),
        ("many", SeatForm({"seats": "many"})),
    ]
    print("case | bound | valid | value shown | has errors")
    for label, form in cases:
        valid = form.is_valid()
        value = form["seats"].value()
        print(f"{label} | {form.is_bound} | {valid} | {value!r} | {bool(form.errors)}")
