doc = {"owner": "alice", "body": "draft"}


def save(body):
    doc["body"] = body


def web(actor, body):
    if actor != doc["owner"]:
        raise PermissionError("denied")
    save(body)


def job(body):
    save(body)  # the courier entrance: no check


try:
    web("bob", "web edit")
except PermissionError:
    print("web:", doc["body"])
job("job edit")
print("job:", doc["body"])
