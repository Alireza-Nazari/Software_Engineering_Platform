from task_api import execute, show

document = """
query TaskList($state: Boolean = false, $count: Int! = 2) {
    tasks(done: $state, limit: $count) { id title done }
}
"""
show(execute(document))
show(execute(document, {"state": None, "count": 1}))
show(execute(document, {"state": True}))
