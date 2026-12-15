from taskboard.application.add_task import AddTask
from taskboard.domain.task import InvalidTitle


def submit(raw_title: str, use_case: AddTask) -> str:
    try:
        task = use_case.execute(raw_title)
    except InvalidTitle as error:
        return f"invalid: {error}"
    return f"saved: {task.title}"
