"""Compare a saved offset with a saved cursor after an insertion."""
from urllib.parse import urlsplit

from lab_support import Ticket, client_for, result_ids

client = client_for()
offset = client.get("/offset-tickets/?ordering=-id&limit=2")
cursor = client.get("/feed/")
print("first offset:", result_ids(offset.data))
print("first cursor:", result_ids(cursor.data))
print("cursor has count:", "count" in cursor.data)

Ticket.objects.create(id=7, title="New login", status="open", priority=5, owner_id=1)
for label, response in [("offset", offset), ("cursor", cursor)]:
    saved_next = urlsplit(response.data["next"])
    following = client.get(f"{saved_next.path}?{saved_next.query}")
    print(f"next {label}:", result_ids(following.data))
