from inspect import getsource
from textwrap import dedent

from fastapi.security import OAuth2PasswordBearer

from password_app import create_app

print(dedent(getsource(OAuth2PasswordBearer.__call__)).strip())
print("admin requirement:", create_app().openapi()["paths"]["/admin"]["get"]["security"])
