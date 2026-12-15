from taskboard.application.add_task import AddTask
from taskboard.infrastructure.memory import MemoryTaskStore
from taskboard.interfaces.text import submit


def main() -> None:
    store = MemoryTaskStore()
    use_case = AddTask(store)
    print(submit("  Read chapter  ", use_case))
    print(submit("   ", use_case))
    print("stored:", [task.title for task in store.snapshot()])


if __name__ == "__main__":
    main()
