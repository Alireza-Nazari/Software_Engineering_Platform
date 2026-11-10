import json
from hashlib import sha256

def input_record(files: dict[str, bytes]) -> str:
    entries = [[name, sha256(files[name]).hexdigest()] for name in sorted(files)]
    return json.dumps(entries, ensure_ascii=True, separators=(",", ":"))
