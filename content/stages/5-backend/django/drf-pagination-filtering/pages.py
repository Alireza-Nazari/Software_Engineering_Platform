"""Run the combined filtering, search, ordering, and page-number request."""
import json
from urllib.parse import urlsplit

from lab_support import client_for

client = client_for()
response = client.get("/tickets/", {
    "status": "open", "search": "login", "min_priority": 2,
    "ordering": "-priority", "page_size": 2,
})
print(response.status_code)
print(json.dumps(response.data, indent=2))
next_url = urlsplit(response.data["next"])
second = client.get(f"{next_url.path}?{next_url.query}")
print("next ids:", [row["id"] for row in second.data["results"]])
print("finished:", second.data["next"] is None)
