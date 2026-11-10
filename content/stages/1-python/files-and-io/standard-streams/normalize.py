import sys

count = 0
for line in sys.stdin:
    name = line.strip()
    if not name:
        continue
    print(name.upper())
    count += 1
print(f"processed {count} names", file=sys.stderr)
