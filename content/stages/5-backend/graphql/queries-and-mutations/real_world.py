import json

from task_api import Store, execute, show

document = """
query ReadCard($id: ID!) {
    task(id: $id) { id title }
}
mutation RenameTask($id: ID!, $title: String!) {
    renameTask(id: $id, title: $title) { id title }
}
"""
payload = {
    "query": document,
    "operationName": "RenameTask",
    "variables": {"id": "1", "title": 'Release "v2"'},
}
# Round-trip the request through JSON, as a client and server would.
wire = json.dumps(payload)
request = json.loads(wire)
store = Store()
show(execute(
    request["query"], request["variables"],
    operation_name=request["operationName"], store=store,
))
show(execute(document, {"id": "1"}, operation_name="ReadCard", store=store))
