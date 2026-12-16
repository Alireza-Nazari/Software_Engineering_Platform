"""A teaching boundary check for Python 3.13; no third-party dependencies."""

import argparse
import ast
import tokenize
from pathlib import Path


def inspect_sources(sources: dict[str, str]) -> list[str]:
    """Forbid direct absolute infrastructure imports in domain Python files.

    Paths use forward slashes relative to a project root. Relative imports in
    domain files are rejected as unsupported evidence, not treated as passing.
    Dynamic imports and dependencies reached through other modules are outside
    this check's scope.
    """
    domain = {
        path: source for path, source in sources.items()
        if path.startswith("domain/") and path.endswith(".py")
    }
    if not domain:
        raise ValueError("no domain Python files were checked")
    violations: list[str] = []
    for path, source in sorted(domain.items()):
        tree = ast.parse(source, filename=path)
        for node in ast.walk(tree):
            targets: list[str] = []
            if isinstance(node, ast.Import):
                targets = [alias.name for alias in node.names]
            elif isinstance(node, ast.ImportFrom):
                if node.level:
                    raise ValueError(
                        f"{path}:{node.lineno} uses an unsupported relative import"
                    )
                targets = [node.module or ""]
            else:
                continue
            for target in targets:
                if target == "infrastructure" or target.startswith("infrastructure."):
                    violations.append(f"{path}:{node.lineno} imports {target}")
    return sorted(violations)


def collect_sources(root: Path) -> dict[str, str]:
    """Read a stable domain tree; never silently skip traversal errors or links."""
    if not root.is_dir():
        raise ValueError("project root is not a directory")
    domain = root / "domain"
    if domain.is_symlink():
        raise ValueError("domain is an unsupported symbolic link")
    if not domain.is_dir():
        raise ValueError("domain is not a directory")

    def stop_on_error(error: OSError) -> None:
        raise error

    sources: dict[str, str] = {}
    # rglob suppresses scanning errors in Python 3.13. A gate must expose them.
    for directory, subdirs, filenames in domain.walk(on_error=stop_on_error):
        subdirs.sort()
        for name in sorted(subdirs + filenames):
            path = directory / name
            if path.is_symlink():
                raise ValueError(
                    f"{path.relative_to(root).as_posix()} is an unsupported symbolic link"
                )
        for name in sorted(filenames):
            if name.endswith(".py"):
                path = directory / name
                if not path.is_file():
                    raise ValueError(f"{path.relative_to(root).as_posix()} is not a regular file")
                # Honor Python's encoding declaration and optional UTF-8 marker.
                with tokenize.open(path) as source_file:
                    sources[path.relative_to(root).as_posix()] = source_file.read()
    return sources


def demo() -> None:
    cases = {
        "clean": {"domain/pricing.py": "from decimal import Decimal\n"},
        "changed": {"domain/pricing.py": "import infrastructure.db as storage\n"},
        "missing": {},
        "relative": {"domain/pricing.py": "from . import pricing\n"},
        "syntax": {"domain/pricing.py": "def broken(\n"},
    }
    for name, sources in cases.items():
        try:
            violations = inspect_sources(sources)
        except (SyntaxError, ValueError) as error:
            print(f"{name}: ERROR {error}")
        else:
            if violations:
                print(f"{name}: FAIL {violations[0]}")
            else:
                print(f"{name}: PASS (1 domain file)")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("root", nargs="?", type=Path, help="project containing domain/")
    mode.add_argument("--demo", action="store_true", help="print a fixed demonstration")
    args = parser.parse_args()
    if args.demo:
        demo()
        return 0
    if args.root is None:
        parser.error("supply a project root or --demo")
    root = Path(args.root)
    try:
        sources = collect_sources(root)
        violations = inspect_sources(sources)
    except (OSError, UnicodeError, SyntaxError, ValueError) as error:
        print(f"ERROR: {error}")
        return 2
    if violations:
        for violation in violations:
            print(f"FAIL: {violation}")
        return 1
    print(f"PASS: checked {len(sources)} domain Python file(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
