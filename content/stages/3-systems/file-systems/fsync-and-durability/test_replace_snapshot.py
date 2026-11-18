"""Native control-flow tests, not power-loss tests. Run with Python 3.13."""

import os
import stat
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from replace_snapshot import replace_snapshot


class SnapshotTests(unittest.TestCase):
    def setUp(self) -> None:
        self.scratch = TemporaryDirectory(dir=Path(__file__).parent)
        self.addCleanup(self.scratch.cleanup)
        self.target = Path(self.scratch.name) / "settings.json"
        self.target.write_bytes(b"old")

    def assert_no_temporary_files(self) -> None:
        self.assertEqual(list(self.target.parent.glob(".snapshot-*")), [])

    def test_file_sync_precedes_replace_and_directory_sync(self) -> None:
        events: list[str] = []
        native_sync = os.fsync
        native_replace = os.replace

        def tracked_sync(fd: int) -> None:
            if stat.S_ISDIR(os.fstat(fd).st_mode):
                self.assertEqual(self.target.read_bytes(), b"new")
                events.append("directory sync")
            else:
                self.assertEqual(os.fstat(fd).st_size, 3)
                self.assertEqual(self.target.read_bytes(), b"old")
                events.append("file sync")
            native_sync(fd)

        def tracked_replace(source: Path, target: Path) -> None:
            self.assertEqual(source.parent, target.parent)
            self.assertEqual(source.read_bytes(), b"new")
            events.append("replace")
            native_replace(source, target)

        with patch("os.fsync", tracked_sync), patch("os.replace", tracked_replace):
            replace_snapshot(self.target, b"new")
        self.assertEqual(events, ["file sync", "replace", "directory sync"])
        self.assert_no_temporary_files()

    def test_file_sync_failure_preserves_old_target(self) -> None:
        failure = OSError("injected file sync error")
        with patch("os.fsync", side_effect=failure):
            with self.assertRaises(OSError) as caught:
                replace_snapshot(self.target, b"new")
        self.assertIs(caught.exception, failure)
        self.assertEqual(self.target.read_bytes(), b"old")
        self.assert_no_temporary_files()

    def test_replace_failure_preserves_old_target(self) -> None:
        failure = OSError("injected replacement error")
        with patch("os.replace", side_effect=failure):
            with self.assertRaises(OSError) as caught:
                replace_snapshot(self.target, b"new")
        self.assertIs(caught.exception, failure)
        self.assertEqual(self.target.read_bytes(), b"old")
        self.assert_no_temporary_files()

    def test_directory_sync_failure_leaves_new_target_visible(self) -> None:
        native_sync = os.fsync
        failure = OSError("injected directory sync error")
        directory_descriptors: list[int] = []

        def fail_directory_sync(fd: int) -> None:
            if stat.S_ISDIR(os.fstat(fd).st_mode):
                directory_descriptors.append(fd)
                raise failure
            native_sync(fd)

        with patch("os.fsync", fail_directory_sync):
            with self.assertRaises(OSError) as caught:
                replace_snapshot(self.target, b"new")
        self.assertIs(caught.exception, failure)
        self.assertEqual(self.target.read_bytes(), b"new")
        self.assertEqual(len(directory_descriptors), 1)
        with self.assertRaises(OSError):
            os.fstat(directory_descriptors[0])
        self.assert_no_temporary_files()

    def test_create_empty_snapshot(self) -> None:
        new_target = self.target.parent / "empty.json"
        replace_snapshot(new_target, b"")
        self.assertEqual(new_target.read_bytes(), b"")
        self.assert_no_temporary_files()

    def test_in_place_truncation_exposes_empty_target(self) -> None:
        with self.target.open("wb"):
            self.assertEqual(self.target.read_bytes(), b"")
        # Replacement's file-sync failure test proves preparation keeps "old".

    def test_cleanup_failure_retains_save_error_context(self) -> None:
        save_error = OSError("injected file sync error")
        cleanup_error = OSError("injected unlink error")
        with patch("os.fsync", side_effect=save_error):
            with patch.object(Path, "unlink", side_effect=cleanup_error):
                with self.assertRaises(OSError) as caught:
                    replace_snapshot(self.target, b"new")
        self.assertIs(caught.exception, cleanup_error)
        self.assertIs(caught.exception.__context__, save_error)
        self.assertEqual(self.target.read_bytes(), b"old")
        self.assertEqual(len(list(self.target.parent.glob(".snapshot-*"))), 1)

    def test_existing_reader_keeps_old_file(self) -> None:
        with self.target.open("rb") as existing_reader:
            replace_snapshot(self.target, b"new")
            self.assertEqual(existing_reader.read(), b"old")
            self.assertEqual(self.target.read_bytes(), b"new")
        self.assert_no_temporary_files()


if __name__ == "__main__":
    unittest.main(verbosity=2)
