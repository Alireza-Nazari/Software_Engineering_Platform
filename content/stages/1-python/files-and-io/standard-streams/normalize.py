import sys

count = 0
for line in sys.stdin:
    name = line.strip()
    if not name:
        continue
    if any(ch.isdigit() for ch in name):
        raise SystemExit(f"invalid name: {name!r}")
    print(name.upper())
    count += 1
label = "name" if count == 1 else "names"
print(f"processed {count} {label}", file=sys.stderr)
