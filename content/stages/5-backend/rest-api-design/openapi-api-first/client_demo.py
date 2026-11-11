"""Exercise the generated client without a server or network connection."""

import httpx2
from jsonschema import Draft202012Validator
from task_api_client import Client
from task_api_client.api.tasks import get_task
from task_api_client.models.task import Task

from contract import TASK


def respond(request: httpx2.Request) -> httpx2.Response:
    print(request.method, request.url.path)
    assert request.method == "GET"
    assert request.url.path == "/tasks/7"
    return httpx2.Response(
        200, json={"id": 7, "title": "Read contract", "done": False}
    )


transport = httpx2.MockTransport(respond)
with httpx2.Client(transport=transport) as http:
    client = Client(base_url="https://tasks.example.test").set_httpx_client(http)
    response = get_task.sync_detailed(7, client=client)
    assert response.status_code == 200
    assert isinstance(response.parsed, Task)
    task = response.parsed
    assert (task.id, task.title, task.done) == (7, "Read contract", False)
    print(task.id, task.title, task.done)

invalid = Task(id=7, title="", done=False)
print("Generated model accepts empty title:", invalid.title == "")
print("Schema accepts it:", Draft202012Validator(TASK).is_valid(invalid.to_dict()))
