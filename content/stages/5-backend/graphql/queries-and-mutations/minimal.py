from task_api import execute, show

show(execute('query ReadCard { task(id: "1") { id title } }'))
