from auth_lab import DEMO_PASSWORD, User
from django.contrib.auth import authenticate
from django.test import Client

maya = User.objects.get(username="maya")
print("stored as raw text:", maya.password == DEMO_PASSWORD)
print("password accepted:", maya.check_password(DEMO_PASSWORD))
print("bad credentials:", authenticate(username="maya", password="wrong") is None)
user = authenticate(username="maya", password=DEMO_PASSWORD)
print("identified:", user.get_username() if user else "nobody")
browser = Client()
print("still anonymous:", browser.get("/account/").status_code)
