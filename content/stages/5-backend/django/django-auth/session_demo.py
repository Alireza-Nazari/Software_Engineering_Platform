from auth_lab import DEMO_PASSWORD
from django.test import Client

browser = Client(enforce_csrf_checks=True)
response = browser.get("/account/")
print("guest:", response.status_code, response["Location"])
browser.get("/accounts/login/")
response = browser.post("/accounts/login/", {
    "username": "maya",
    "password": DEMO_PASSWORD,
    "csrfmiddlewaretoken": browser.cookies["csrftoken"].value,
})
print("login:", response.status_code, response["Location"])
print("account:", browser.get("/account/").status_code)
print("GET logout:", browser.get("/accounts/logout/").status_code)
print("POST without token:", browser.post("/accounts/logout/").status_code)
response = browser.post("/accounts/logout/", {
    "csrfmiddlewaretoken": browser.cookies["csrftoken"].value,
})
print("POST logout:", response.status_code)
print("after logout:", browser.get("/account/").status_code)
