from first_form import SeatForm


if __name__ == "__main__":
    blank = SeatForm(initial={"seats": 2})
    empty = SeatForm({})
    valid = SeatForm({"seats": "2"})
    print("blank:", blank.is_bound, blank.is_valid(), bool(blank.errors))
    print("empty:", empty.is_bound, empty.is_valid(), empty.has_error("seats", "required"))
    print("valid:", valid.is_valid(), valid.cleaned_data)
