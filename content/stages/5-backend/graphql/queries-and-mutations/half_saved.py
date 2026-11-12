import json

from task_api import Store, execute, show

store = Store()
document = """
mutation HalfSaved {
    first: setDone(id: "1", done: true) { done }
    second: renameTask(id: "1", title: " ") { title }
}
"""
result = execute(document, store=store)
formatted = result.formatted
for error in formatted.get("errors", []):
    error.pop("locations", None)  # keep the display short
print(json.dumps(formatted, sort_keys=True))
show(execute('query Check { task(id: "1") { done title } }', store=store))
