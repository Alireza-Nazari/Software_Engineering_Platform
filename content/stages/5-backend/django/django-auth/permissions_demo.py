from auth_lab import DEMO_PASSWORD, User
from django.contrib.auth.models import Group, Permission
from django.test import Client

browser = Client()
browser.login(username="maya", password=DEMO_PASSWORD)
print("before grant:", browser.get("/directory/").status_code)
readers = Group.objects.create(name="Directory readers")
permission = Permission.objects.get(
    content_type__app_label="auth", codename="view_user",
)
readers.permissions.add(permission)
maya = User.objects.get(username="maya")
maya.groups.add(readers)
response = browser.get("/directory/")
print("after grant:", response.status_code, response.content.decode())
print("admin staff:", maya.is_staff)
maya.groups.remove(readers)
print("after removal:", browser.get("/directory/").status_code)
