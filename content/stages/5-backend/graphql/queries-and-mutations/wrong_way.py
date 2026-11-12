from task_api import Store, execute, show

title = 'Release "v2"'
pasted = f'mutation {{ renameTask(id: "1", title: "{title}") {{ id title }} }}'
result = execute(pasted)
print("data:", result.data)
print(result.errors[0].message if result.errors else "no errors")

safe = "mutation Rename($id: ID!, $title: String!) { renameTask(id: $id, title: $title) { id title } }"
show(execute(safe, {"id": "1", "title": title}, store=Store()))
