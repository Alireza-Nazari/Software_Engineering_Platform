def load_count(text: str) -> int:
    try:
        return int(text)
    except ValueError as error:
        raise ValueError("seat count must be a whole number") from error

print(load_count("four"))
