from auth_lab import User
from django.contrib.auth.models import Permission

maya = User.objects.get(username="maya")
print("first check:", maya.has_perm("auth.view_user"))
permission = Permission.objects.get(
    content_type__app_label="auth", codename="view_user",
)
maya.user_permissions.add(permission)
print("same instance:", maya.has_perm("auth.view_user"))
maya = User.objects.get(pk=maya.pk)
print("new instance:", maya.has_perm("auth.view_user"))
