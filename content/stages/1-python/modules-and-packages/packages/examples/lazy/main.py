import sys
import reportkit

print("reportkit.charts" in sys.modules)
print(reportkit.total([1, 2]))
print(reportkit.charts.draw([1, 2]))
print("reportkit.charts" in sys.modules)
print(reportkit.charts is sys.modules["reportkit.charts"])
