import sys

def remaining(total: int, completed: int) -> int:
    return total - completed

def main() -> int:
    print("Lessons left:", remaining(5, 3))
    return 0

if __name__ == "__main__":
    sys.exit(main())
