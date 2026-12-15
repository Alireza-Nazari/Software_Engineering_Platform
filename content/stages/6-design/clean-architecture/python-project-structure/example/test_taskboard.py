"""Run from example/ with: python3 -B test_taskboard.py."""

import ast
from dataclasses import FrozenInstanceError
from pathlib import Path
import unittest

from taskboard.application.add_task import AddTask
from taskboard.domain.task import InvalidTitle, Task
from taskboard.infrastructure.memory import MemoryTaskStore
from taskboard.interfaces.text import submit


class RecordingStore:
    def __init__(self) -> None:
        self.saved: list[Task] = []

    def add(self, task: Task) -> None:
        self.saved.append(task)


class TaskboardTests(unittest.TestCase):
    def test_domain_normalizes_title(self) -> None:
        self.assertEqual(Task("  Read chapter  ").title, "Read chapter")

    def test_domain_rejects_blank_title(self) -> None:
        for raw in ["", "   ", "\t\n"]:
            with self.subTest(raw=raw):
                with self.assertRaisesRegex(InvalidTitle, "title must not be blank"):
                    Task(raw)

    def test_domain_rejects_later_title_assignment(self) -> None:
        task = Task("Read")
        with self.assertRaises(FrozenInstanceError):
            setattr(task, "title", "")
        self.assertEqual(task.title, "Read")

    def test_use_case_saves_valid_task(self) -> None:
        store = RecordingStore()
        task = AddTask(store).execute("  Read chapter  ")
        self.assertEqual(store.saved, [Task("Read chapter")])
        self.assertIs(store.saved[0], task)

    def test_invalid_input_never_reaches_store(self) -> None:
        store = RecordingStore()
        with self.assertRaises(InvalidTitle):
            AddTask(store).execute("   ")
        self.assertEqual(store.saved, [])

    def test_memory_store_instances_and_snapshots_are_independent(self) -> None:
        first = MemoryTaskStore()
        second = MemoryTaskStore()
        first.add(Task("One"))
        snapshot = first.snapshot()
        first.add(Task("Two"))
        self.assertEqual(snapshot, (Task("One"),))
        self.assertEqual(first.snapshot(), (Task("One"), Task("Two")))
        self.assertEqual(second.snapshot(), ())

    def test_text_adapter_translates_both_outcomes(self) -> None:
        store = RecordingStore()
        use_case = AddTask(store)
        self.assertEqual(submit("  Read chapter  ", use_case), "saved: Read chapter")
        self.assertEqual(submit("  ", use_case), "invalid: title must not be blank")
        self.assertEqual(len(store.saved), 1)

    def test_text_adapter_does_not_hide_storage_errors(self) -> None:
        class FailingStore:
            def __init__(self, error: Exception) -> None:
                self.error = error

            def add(self, task: Task) -> None:
                raise self.error

        for error in (ValueError("bad storage setting"), RuntimeError("storage unavailable")):
            with self.subTest(error=type(error).__name__):
                use_case = AddTask(FailingStore(error))
                with self.assertRaises(type(error)) as raised:
                    submit("Read", use_case)
                self.assertIs(raised.exception, error)

    def test_core_source_imports_stay_inward(self) -> None:
        root = Path(__file__).parent / "taskboard"
        self.assertEqual((root / "__init__.py").read_text().strip(), "")
        allowed_by_layer = {
            "domain": ("dataclasses", "taskboard.domain"),
            "application": ("typing", "taskboard.domain", "taskboard.application"),
        }
        for layer, allowed in allowed_by_layer.items():
            for path in sorted((root / layer).rglob("*.py")):
                for node in ast.walk(ast.parse(path.read_text())):
                    targets: list[str] = []
                    if isinstance(node, ast.Import):
                        targets = [alias.name for alias in node.names]
                    elif isinstance(node, ast.ImportFrom):
                        self.assertEqual(node.level, 0, f"Use absolute imports: {path.name}")
                        # Check from-package imports too: the imported name can be a module.
                        base = node.module or ""
                        targets = [f"{base}.{alias.name}" for alias in node.names]
                    for target in targets:
                        self.assertTrue(
                            any(target == prefix or target.startswith(prefix + ".")
                                for prefix in allowed),
                            f"Forbidden import: {path.relative_to(root)} -> {target}",
                        )


if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(TaskboardTests)
    result = unittest.TestResult()
    suite.run(result)
    for test, detail in result.failures + result.errors:
        print(test)
        print(detail)
    if not result.wasSuccessful():
        raise SystemExit(1)
    print(f"{result.testsRun} tests passed")
