from auth_lab import DEMO_PASSWORD, User
from django.contrib.sessions.models import Session
from django.test import Client

laptop = Client()
laptop.login(username="maya", password=DEMO_PASSWORD)
row = Session.objects.get()
print("session keys:", sorted(row.get_decoded()))

phone = Client()
phone.login(username="maya", password=DEMO_PASSWORD)
print("session rows:", Session.objects.count())
phone.post("/accounts/logout/")
print("phone after logout:", phone.get("/account/").status_code)
print("laptop after phone logout:", laptop.get("/account/").status_code)

maya = User.objects.get(username="maya")
maya.set_password("replacement-local-password-42!")
maya.save(update_fields=["password"])
print("laptop after password change:", laptop.get("/account/").status_code)
print("old row still stored:", Session.objects.filter(pk=row.pk).exists())
