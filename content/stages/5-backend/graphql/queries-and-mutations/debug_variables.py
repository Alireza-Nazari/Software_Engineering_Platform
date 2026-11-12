from task_api import execute, show

document = """
query Limited($count: Int!) {
    tasks(limit: $count) { id }
}
"""
bad = execute(document, {"count": "1"})
print("data:", bad.data)
for error in bad.errors or []:
    print(error.message, "| path:", error.path)
show(execute(document, {"count": 1}))

# A valid request whose resolver raises: an execution error.
zero = execute(document, {"count": 0})
print("data:", zero.data)
for error in zero.errors or []:
    print(error.message, "| path:", error.path)
