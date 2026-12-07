"""Standard-library contract tests for the lesson's host; no packages are installed."""

from contextlib import redirect_stdout
from importlib.metadata import EntryPoint
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from unittest.mock import patch
import csv
import sys

from entry_point_lab import GROUP, Exporter, load_registry, prepare_fixture, render


def text_export(rows: list[str]) -> str:
    return " | ".join(rows)


class LoaderTests(TestCase):
    def test_load_enabled_only(self) -> None:
        points = [
            EntryPoint(name="text", value="good:export", group=GROUP),
            EntryPoint(name="off", value="missing:export", group=GROUP),
            EntryPoint(name="text", value="other:export", group="other.group"),
        ]
        with patch.object(EntryPoint, "load", autospec=True, return_value=text_export) as load:
            registry = load_registry(points, {"text"})
            load.assert_called_once_with(points[0])
        self.assertEqual(list(registry), ["text"])
        self.assertEqual(render(registry, "text", ["Ada", "Lin"]), "Ada | Lin")

    def test_selected_targets_load_in_name_order(self) -> None:
        points = [
            EntryPoint(name="zebra", value="zebra:export", group=GROUP),
            EntryPoint(name="alpha", value="alpha:export", group=GROUP),
        ]
        loaded_names: list[str] = []

        def load(point: EntryPoint) -> Exporter:
            loaded_names.append(point.name)
            return text_export

        with patch.object(EntryPoint, "load", autospec=True, side_effect=load):
            registry = load_registry(points, {"zebra", "alpha"})
        self.assertEqual(loaded_names, ["alpha", "zebra"])
        self.assertEqual(list(registry), ["alpha", "zebra"])

    def test_duplicates_fail_before_any_load(self) -> None:
        points = [
            EntryPoint(name="text", value="one:export", group=GROUP),
            EntryPoint(name="text", value="two:export", group=GROUP),
        ]
        for order in (points, list(reversed(points))):
            with self.subTest(order=[p.value for p in order]):
                with patch.object(EntryPoint, "load") as load:
                    with self.assertRaisesRegex(ValueError, "duplicate exporter: text"):
                        load_registry(order, {"text"})
                    load.assert_not_called()

    def test_missing_name_fails_before_load(self) -> None:
        points = [EntryPoint(name="text", value="one:export", group=GROUP)]
        with patch.object(EntryPoint, "load") as load:
            with self.assertRaisesRegex(ValueError, "missing exporters: csv, xml"):
                load_registry(points, {"text", "xml", "csv"})
            load.assert_not_called()

    def test_disabled_duplicates_are_ignored(self) -> None:
        point = EntryPoint(name="off", value="missing:export", group=GROUP)
        with patch.object(EntryPoint, "load") as load:
            self.assertEqual(dict(load_registry([point, point], set())), {})
            load.assert_not_called()

    def test_import_error_retains_cause(self) -> None:
        point = EntryPoint(name="text", value="missing:export", group=GROUP)
        original = ModuleNotFoundError("missing dependency")
        with patch.object(EntryPoint, "load", side_effect=original):
            with self.assertRaisesRegex(RuntimeError, "cannot load text") as caught:
                load_registry([point], {"text"})
        self.assertIs(caught.exception.__cause__, original)

    def test_non_callable_rejected(self) -> None:
        point = EntryPoint(name="text", value="bad:export", group=GROUP)
        with patch.object(EntryPoint, "load", return_value=42):
            with self.assertRaisesRegex(TypeError, "not callable: text"):
                load_registry([point], {"text"})

    def test_later_load_failure_stops_publication_but_not_earlier_effects(self) -> None:
        points = [
            EntryPoint(name=name, value=f"{name}:export", group=GROUP)
            for name in ("alpha", "beta", "gamma")
        ]
        effects: list[str] = []

        def load(point: EntryPoint) -> Exporter:
            effects.append(point.name)
            if point.name == "beta":
                raise ImportError("missing dependency")
            return text_export

        active = {"old": text_export}
        with patch.object(EntryPoint, "load", autospec=True, side_effect=load):
            with self.assertRaisesRegex(RuntimeError, "cannot load beta"):
                active = dict(load_registry(points, {"alpha", "beta", "gamma"}))
        self.assertEqual(list(active), ["old"])
        self.assertEqual(effects, ["alpha", "beta"])

    def test_published_mapping_rejects_assignment(self) -> None:
        point = EntryPoint(name="text", value="good:export", group=GROUP)
        with patch.object(EntryPoint, "load", return_value=text_export):
            registry = load_registry([point], {"text"})
        with self.assertRaises(TypeError):
            registry["new"] = text_export  # type: ignore[index]


class FixtureTests(TestCase):
    def test_csv_round_trips_fields_without_changing_input(self) -> None:
        with TemporaryDirectory() as scratch:
            installed = prepare_fixture(Path(scratch))
            point = EntryPoint(name="csv", value="sea_report_csv:export", group=GROUP)
            with patch.object(sys, "path", [str(installed), *sys.path]):
                try:
                    with redirect_stdout(StringIO()):
                        registry = load_registry([point], {"csv"})
                    for fields in ([], [""], ["Ada", "Lin, Jr."], ['a"b', "x\ny", "x\ry", "Zoë"]):
                        with self.subTest(fields=fields):
                            original = fields.copy()
                            output = render(registry, "csv", fields)
                            self.assertEqual(list(csv.reader(StringIO(output, newline=""))), [original])
                            self.assertEqual(fields, original)
                finally:
                    sys.modules.pop("sea_report_csv", None)


class RenderTests(TestCase):
    def test_unknown_name(self) -> None:
        with self.assertRaisesRegex(ValueError, "unknown exporter: xml"):
            render({"text": text_export}, "xml", [])

    def test_plugin_key_error_is_not_unknown_name(self) -> None:
        def broken(rows: list[str]) -> str:
            raise KeyError("template")

        with self.assertRaisesRegex(RuntimeError, "exporter failed: text") as caught:
            render({"text": broken}, "text", ["Ada"])
        self.assertIsInstance(caught.exception.__cause__, KeyError)

    def test_caller_rows_survive_plugin_mutation(self) -> None:
        def mutating(rows: list[str]) -> str:
            rows.clear()
            return "empty"

        rows = ["Ada"]
        self.assertEqual(render({"text": mutating}, "text", rows), "empty")
        self.assertEqual(rows, ["Ada"])

    def test_wrong_return_type_detected(self) -> None:
        point = EntryPoint(name="bad", value="bad:export", group=GROUP)
        with patch.object(EntryPoint, "load", return_value=lambda rows: b"bytes"):
            registry = load_registry([point], {"bad"})
        with self.assertRaisesRegex(TypeError, "must return str: bad"):
            render(registry, "bad", [])

    def test_empty_and_unicode_rows(self) -> None:
        self.assertEqual(render({"text": text_export}, "text", []), "")
        self.assertEqual(render({"text": text_export}, "text", ["Zoë"]), "Zoë")

    def test_callable_with_wrong_signature_fails_at_invocation(self) -> None:
        def no_arguments() -> str:
            return "cannot accept rows"

        point = EntryPoint(name="bad", value="bad:export", group=GROUP)
        with patch.object(EntryPoint, "load", return_value=no_arguments):
            registry = load_registry([point], {"bad"})
        with self.assertRaisesRegex(RuntimeError, "exporter failed: bad") as caught:
            render(registry, "bad", [])
        self.assertIsInstance(caught.exception.__cause__, TypeError)


if __name__ == "__main__":
    main()
