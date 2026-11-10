source: dict[int, int] = {7: 1200}
search: dict[int, int] = {7: 1200}
try:
    source[7] = 1350
    raise RuntimeError("process stopped before search write")
except RuntimeError:
    print("request interrupted")
print("source:", source[7])
print("search:", search[7])
