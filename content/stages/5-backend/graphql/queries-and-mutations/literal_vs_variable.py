import json

from task_api import Store, execute

literal = 'query { task(id: "1") { title } }'
variable = "query Read($id: ID!) { task(id: $id) { title } }"

# The same request sent as an HTTP-shaped JSON body: document text plus variables.
body = json.dumps({"query": variable, "variables": {"id": "1"}})
print(body)

store = Store()
for label, source, values in [
    ("literal", literal, None),
    ("variable", variable, {"id": "1"}),
]:
    print(label, execute(source, values, store=store).formatted)

# One variable document serves many ids. The literal document needs new text each time.
for task_id in ["1", "2", "9"]:
    print(task_id, execute(variable, {"id": task_id}, store=store).formatted)
