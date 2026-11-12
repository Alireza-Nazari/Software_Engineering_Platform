from memory_profiler import profile  # type: ignore[import-untyped]


@profile  # type: ignore[untyped-decorator]
def copy_payload() -> int:
    source = bytearray(16 * 1024 * 1024)
    copied = source[:]
    del source
    return len(copied)


if __name__ == "__main__":
    print(copy_payload())
