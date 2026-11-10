"""Import report without starting its command-line demonstration."""

import report

print("client:", __name__)
print("library:", report.__name__)
print("custom total:", report.total([2, 3]))
