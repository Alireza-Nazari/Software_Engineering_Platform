from task_api import execute, show

document = """
query Limited($count: Int!) {
    tasks(limit: $count) { id }
}
"""
bad = execute(document, {"count": "1"})
print("data:", bad.data)
for error in bad.errors or []:
    print(error.message)
show(execute(document, {"count": 1}))
