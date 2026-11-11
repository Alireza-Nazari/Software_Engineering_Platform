import lab
from rest_framework.test import APIClient

anonymous = APIClient(enforce_csrf_checks=True)
response = anonymous.get("/identity/")
print("missing:", response.status_code, response["WWW-Authenticate"])
print("invalid:", lab.token_client("wrong").get("/identity/").status_code)
alice = lab.token_client(lab.ALICE_TOKEN)
response = alice.get("/identity/")
print("valid:", response.status_code, response.data["user"])
print("staff only:", alice.get("/staff/").status_code)
print("session missing:", anonymous.get("/session/").status_code)
print("public missing:", anonymous.get("/public/").status_code)
print("public invalid:", lab.token_client("wrong").get("/public/").status_code)

session = APIClient(enforce_csrf_checks=True)
assert session.login(username="alice", password="lesson-password")
print("session read:", session.get("/session/").status_code)
print("session write without CSRF:", session.post("/session/", {}, format="json").status_code)
