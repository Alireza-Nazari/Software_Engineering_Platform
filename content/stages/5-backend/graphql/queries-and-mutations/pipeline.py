from graphql import ExecutionResult, execute, parse, validate

from task_api import SCHEMA

calls: list[str] = []


def watched_tasks(info: object, done: bool, limit: int) -> list[object]:
    calls.append(f"tasks(done={done!r}, limit={limit!r})")
    return []


root = {"tasks": watched_tasks}

# Stage 1-2: parse, then validate the whole document against the schema.
document = parse('query Bad { tasks { id colour } }')
print("validation:", [e.message for e in validate(SCHEMA, document)])

# Stage 3: coercion of variables fails before any resolver runs.
document = parse("query Limited($count: Int!) { tasks(limit: $count) { id } }")
print("validation:", validate(SCHEMA, document))
result = execute(SCHEMA, document, root_value=root, variable_values={"count": "1"})
assert isinstance(result, ExecutionResult)
print("data:", result.data)
print("error:", result.errors[0].message if result.errors else None)
print("resolver calls:", calls)

# Stage 4: with a correct variable, the resolver finally runs.
result = execute(SCHEMA, document, root_value=root, variable_values={"count": 1})
assert isinstance(result, ExecutionResult)
print("data:", result.data)
print("resolver calls:", calls)
