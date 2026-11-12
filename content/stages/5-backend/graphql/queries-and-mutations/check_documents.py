"""Validate every saved .graphql document against the schema."""

import sys
from pathlib import Path

from graphql import parse, validate

from task_api import SCHEMA

failed = False
for path in sorted(Path("documents").glob("*.graphql")):
    errors = validate(SCHEMA, parse(path.read_text()))
    print(f"{path.name}: {'ok' if not errors else 'INVALID'}")
    for error in errors:
        print("  ", error.message)
    failed = failed or bool(errors)
sys.exit(1 if failed else 0)
