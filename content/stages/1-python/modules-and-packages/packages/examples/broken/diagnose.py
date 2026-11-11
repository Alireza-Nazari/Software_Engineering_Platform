import sys
import reportkit

print(reportkit.__all__)
print("total" in vars(reportkit))
print("reportkit.totals" in sys.modules)
try:
    getattr(reportkit, "total")
except AttributeError:
    print("missing package binding")

from reportkit.totals import total

print(total([3, 4]))
print("total" in vars(reportkit))
