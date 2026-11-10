import json
from urllib.parse import parse_qs, urlsplit

url = urlsplit("/rooms/7/reservations?preview=true")
body = json.loads('{"guest": "Mina", "seats": 2}')
print(url.path)
print(parse_qs(url.query))
print(body)
