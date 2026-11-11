"""Check observable endpoint contracts, including authorization before counting."""
from lab_support import client_for, result_ids

from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

client = client_for()
checks = 0
with CaptureQueriesContext(connection) as queries:
    first = client.get("/tickets/?status=open&ordering=-priority")
assert first.data["count"] == 4
assert result_ids(first.data) == [2, 4]
checks += 2
print("page query count:", len(queries))

capped = client.get("/tickets/?page_size=999")
assert len(capped.data["results"]) == 3
assert client.get("/tickets/?status=unknown").status_code == 400
assert client.get("/tickets/?min_priority=oops").status_code == 400
assert client.get("/tickets/?page=999").status_code == 404
checks += 4

empty = client.get("/tickets/?search=absent")
assert empty.status_code == 200 and empty.data["count"] == 0
assert empty.data["results"] == [] and empty.data["next"] is None
other_user = client_for(2).get("/tickets/")
assert other_user.data["count"] == 1 and result_ids(other_user.data) == [6]
assert client.get("/tickets/6/").status_code == 404
assert APIClient().get("/tickets/").status_code == 401
checks += 5

closed = client.get("/tickets/3/?status=open")
assert closed.status_code == 404
unlisted_order = client.get("/tickets/?ordering=owner_id")
assert result_ids(unlisted_order.data) == [2, 4]
checks += 2
print("contract checks:", checks, "passed")
