"""CI check: validate every .graphql document against a schema file.

Usage: python check_documents.py schema.graphql documents/
Exits 1 when any document is invalid. Tested with graphql-core 3.3.2.
"""
import sys
from pathlib import Path

from graphql import GraphQLError, build_schema, parse, validate


def main(schema_path: str, documents_dir: str) -> int:
    schema = build_schema(Path(schema_path).read_text())
    # Join all files so a fragment defined in one file can be spread in another.
    files = sorted(Path(documents_dir).rglob("*.graphql"))
    combined = "\n".join(path.read_text() for path in files)
    try:
        errors = validate(schema, parse(combined))
    except GraphQLError as syntax_error:
        errors = [syntax_error]
    for error in errors:
        print(error.message)
    print(f"{len(files)} file(s), {len(errors)} error(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
