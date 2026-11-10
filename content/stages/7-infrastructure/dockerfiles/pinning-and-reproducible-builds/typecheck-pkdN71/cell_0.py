registry = {"python:3.13-slim-bookworm": "image-A"}
recorded = registry["python:3.13-slim-bookworm"]
registry["python:3.13-slim-bookworm"] = "image-B"
print("tag now:", registry["python:3.13-slim-bookworm"])
print("recorded:", recorded)
