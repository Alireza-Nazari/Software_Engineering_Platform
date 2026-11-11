import reportkit
from reportkit import total
from reportkit.totals import _check

print(total([3, 4]))
print(total is reportkit.totals.total)
print(reportkit.__all__)
print(_check([3, 4]))
