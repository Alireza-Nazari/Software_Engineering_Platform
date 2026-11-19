"""Native control-flow tests, not power-loss tests. Run with Python 3.13."""

import os
import stat
import sys
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from replace_snapshot import replace_snapshot
from full_sync_macos import main as macos_main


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

    def test_failed_pages_model_requires_a_fresh_snapshot(self) -> None:
        """Model discarded writeback pages; do not induce a real disk failure."""
        payload = b'{"theme":"dark"}\n'  # The application's retained copy.
        native_sync = os.fsync
        failed_inode: int | None = None
        failed_fd: int | None = None
        saved: dict[int, bytes] = {}
        names: list[Path] = []
        events: list[str] = []

        def sync_with_discarded_pages(fd: int) -> None:
            nonlocal failed_inode, failed_fd
            info = os.fstat(fd)
            if stat.S_ISDIR(info.st_mode):
                events.append("directory sync")
                native_sync(fd)
                return
            if info.st_ino == failed_inode:
                # The model has no dirty pages left: success saves nothing.
                events.append("empty retry")
                return
            temporary, = self.target.parent.glob(".snapshot-*")
            names.append(temporary)
            self.assertEqual(temporary.read_bytes(), payload)
            events.append("file sync")
            if failed_inode is None:
                failed_inode = info.st_ino
                failed_fd = os.dup(fd)  # Keep the failed inode alive for the test.
                self.addCleanup(os.close, failed_fd)
                raise OSError("modeled writeback failure: pages marked clean")
            native_sync(fd)
            saved[info.st_ino] = temporary.read_bytes()

        with patch("os.fsync", sync_with_discarded_pages):
            with self.assertRaisesRegex(OSError, "pages marked clean"):
                replace_snapshot(self.target, payload)
            self.assertEqual(events, ["file sync"])  # No hidden retry or success.
            self.assertEqual(self.target.read_bytes(), b"old")
            self.assert_no_temporary_files()
            assert failed_fd is not None
            os.fsync(failed_fd)  # Successful retry still saved no modeled bytes.
            self.assertEqual(saved, {})
            replace_snapshot(self.target, payload)  # Rebuild from the application's copy.

        self.assertEqual(events, ["file sync", "empty retry", "file sync", "directory sync"])
        self.assertEqual(len(names), 2)
        self.assertNotEqual(names[0], names[1])
        self.assertNotEqual(self.target.stat().st_ino, failed_inode)
        self.assertEqual(saved[self.target.stat().st_ino], payload)
        self.assertEqual(self.target.read_bytes(), payload)
        self.assert_no_temporary_files()

    def test_directory_error_recovery_rewrites_retained_snapshot(self) -> None:
        native_sync = os.fsync
        payload = b'{"theme":"dark"}\n'

        def fail_directory_sync(fd: int) -> None:
            if stat.S_ISDIR(os.fstat(fd).st_mode):
                raise OSError("injected directory sync error")
            native_sync(fd)

        with patch("os.fsync", fail_directory_sync):
            with self.assertRaises(OSError):
                replace_snapshot(self.target, payload)
        with self.target.open("rb") as unconfirmed:
            replace_snapshot(self.target, payload)
            self.assertNotEqual(os.fstat(unconfirmed.fileno()).st_ino, self.target.stat().st_ino)
            self.assertEqual(unconfirmed.read(), payload)
        self.assertEqual(self.target.read_bytes(), payload)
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


@unittest.skipUnless(sys.platform == "darwin", "requires macOS F_FULLFSYNC")
class MacOSSequenceTests(unittest.TestCase):
    def test_full_sync_precedes_replace_and_directory_sync(self) -> None:
        import fcntl

        native_fcntl = fcntl.fcntl
        native_replace = os.replace
        native_sync = os.fsync
        events: list[str] = []

        def full_sync(fd: int, command: int) -> int:
            self.assertEqual(command, fcntl.F_FULLFSYNC)
            self.assertTrue(stat.S_ISREG(os.fstat(fd).st_mode))
            self.assertEqual(os.fstat(fd).st_size, len(b'{"theme":"dark"}\n'))
            events.append("full file sync")
            return native_fcntl(fd, command)

        def replace(source: Path, target: Path) -> None:
            self.assertEqual(source.parent, target.parent)
            self.assertEqual(source.read_bytes(), b'{"theme":"dark"}\n')
            events.append("replace")
            native_replace(source, target)

        def directory_sync(fd: int) -> None:
            self.assertTrue(stat.S_ISDIR(os.fstat(fd).st_mode))
            events.append("directory sync")
            native_sync(fd)

        output = StringIO()
        with patch("fcntl.fcntl", full_sync), patch("os.replace", replace):
            with patch("os.fsync", directory_sync), redirect_stdout(output):
                macos_main()
        self.assertEqual(events, ["full file sync", "replace", "directory sync"])
        self.assertIn("directory fsync completed", output.getvalue())

    def test_each_failure_prevents_completion_message(self) -> None:
        for operation in ("fcntl.fcntl", "os.replace", "os.fsync"):
            with self.subTest(operation=operation):
                failure = OSError("injected " + operation)
                output = StringIO()
                with patch(operation, side_effect=failure), redirect_stdout(output):
                    with self.assertRaises(OSError) as caught:
                        macos_main()
                self.assertIs(caught.exception, failure)
                self.assertEqual(output.getvalue(), "")


if __name__ == "__main__":
    unittest.main(verbosity=2)
