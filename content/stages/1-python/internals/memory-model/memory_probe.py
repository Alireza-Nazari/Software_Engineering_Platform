import tracemalloc


def main() -> None:
    history: list[bytearray] = []

    def receive() -> None:
        payload = bytearray(200_000)
        history.append(payload)  # Retains the request body after this call.
        del payload

    tracemalloc.start()
    try:
        before, _ = tracemalloc.get_traced_memory()
        for _ in range(3):
            receive()
        retained, peak = tracemalloc.get_traced_memory()
        print("retained entries:", len(history))
        print("traced memory grew:", retained > before)
        history.clear()
        released, _ = tracemalloc.get_traced_memory()
        print("after clear:", len(history))
        print("traced memory fell:", released < retained)
        print("peak covered retained:", peak >= retained)
    finally:
        tracemalloc.stop()


if __name__ == "__main__":
    main()
