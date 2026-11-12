from task_api import Store, execute, show

store = Store()
document = """
mutation TwoEdits($id: ID!) {
    first: setDone(id: $id, done: true) { id done }
    second: setDone(id: $id, done: false) { id done }
}
"""
show(execute(document, {"id": "1"}, store=store))
show(execute('query Check { task(id: "1") { done } }', store=store))
