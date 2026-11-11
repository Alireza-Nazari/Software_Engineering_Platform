import reportkit

print(reportkit.LABEL)
print(hasattr(reportkit, "totals"))
import reportkit.totals

print(reportkit.totals.total([3, 4]))
import reportkit

print("done")
