import json
from pathlib import Path

from catalog import app

document = app.openapi()
target = Path("openapi.json")
target.write_text(
    json.dumps(document, indent=2, sort_keys=True) + "\n",
    encoding="utf-8",
)
print(f"{target.name}: OpenAPI {document['openapi']}")
print("Paths:", sorted(document["paths"]))
