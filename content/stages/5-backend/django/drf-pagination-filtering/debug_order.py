"""Reproduce slicing a QuerySet too early, then repair the operation order."""
from lab_support import Ticket

visible = Ticket.objects.filter(owner_id=1).order_by("id")
try:
    wrong = visible[:2].filter(status="open")
    print(list(wrong.values_list("id", flat=True)))
except TypeError as error:
    print(type(error).__name__ + ":", error)

fixed = visible.filter(status="open").order_by("-priority", "id")[:2]
print("fixed ids:", list(fixed.values_list("id", flat=True)))
