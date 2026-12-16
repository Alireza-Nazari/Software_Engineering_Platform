"""Run this lesson's Cypher examples and local exercise tests on Neo4j 2026.10.2.

Uses Python 3.13's standard library and Neo4j's Query API. Set NEO4J_HTTP_URL,
NEO4J_USER, and NEO4J_PASSWORD for your disposable database. Run with python3 -B.
No database is started and no files are written by this helper.
"""
from __future__ import annotations

import argparse
import base64
from collections.abc import Mapping
from contextlib import redirect_stdout
import io
import json
import os
from pathlib import Path
import re
import textwrap
from typing import Any
import urllib.error
import urllib.request

LESSON = Path(__file__).resolve().parent
LAB_LABELS = (
    "CCMIntro", "CCMDraft", "CCMCustomer", "CCMTopic", "CCMBadCustomer",
    "CCMBadTopic", "CCMFixCustomer", "CCMFixTopic", "CCMNull",
    "CCMCatalogCustomer",
)
EXERCISE_LABELS = ("CCMExerciseCustomer", "CCMExerciseTopic")
EXPECTED_ERRORS = {
    "constraint-conflict": "Neo.ClientError.Schema.ConstraintValidationFailed",
    "null-identity": "Neo.ClientError.Statement.SemanticError",
}


class CypherError(RuntimeError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


def request(statement: str, parameters: Mapping[str, object] | None = None) -> dict[str, Any]:
    """Submit one Cypher 5 statement through the Query API."""
    base = os.environ.get("NEO4J_HTTP_URL", "http://127.0.0.1:7474").rstrip("/")
    database = os.environ.get("NEO4J_DATABASE", "neo4j")
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    user = os.environ.get("NEO4J_USER")
    if user:
        secret = f"{user}:{os.environ['NEO4J_PASSWORD']}".encode()
        headers["Authorization"] = "Basic " + base64.b64encode(secret).decode()
    payload = {"statement": "CYPHER 5 " + statement, "parameters": dict(parameters or {})}
    query_request = urllib.request.Request(
        f"{base}/db/{database}/query/v2", data=json.dumps(payload).encode(), headers=headers
    )
    try:
        with urllib.request.urlopen(query_request, timeout=30) as response:
            result: dict[str, Any] = json.load(response)
    except urllib.error.HTTPError as error:
        result = json.load(error)
        if not result.get("errors"):
            raise
    if result.get("errors"):
        query_error = result["errors"][0]
        raise CypherError(query_error["code"], query_error["message"])
    return result


def execute(statement: str, parameters: Mapping[str, object] | None = None) -> list[dict[str, object]]:
    """Commit one statement and return only its result rows."""
    result = request(statement, parameters)
    data = result.get("data", {"fields": [], "values": []})
    return [dict(zip(data["fields"], values, strict=True)) for values in data["values"]]


def clear_labels(labels: tuple[str, ...]) -> None:
    # Labels come only from the fixed lists above, never from learner input.
    predicate = " OR ".join(f"n:{label}" for label in labels)
    execute(f"MATCH (n) WHERE {predicate} DETACH DELETE n")


def reset() -> None:
    """Reset only the two exercise labels; preserve the laboratory examples."""
    clear_labels(EXERCISE_LABELS)
    execute("CREATE CONSTRAINT ccm_ex_customer_id IF NOT EXISTS "
            "FOR (c:CCMExerciseCustomer) REQUIRE c.id IS UNIQUE")
    execute("CREATE CONSTRAINT ccm_ex_topic_id IF NOT EXISTS "
            "FOR (t:CCMExerciseTopic) REQUIRE t.id IS UNIQUE")


def laboratory() -> None:
    """Run each lab block and compare its output with the lesson, in reading order."""
    clear_labels(LAB_LABELS)
    source = (LESSON / "index.mdx").read_text()
    blocks = re.findall(
        r'```cypher title="([^"]+)"\n(.*?)\n```\s+```output\n(.*?)\n```', source, re.S
    )
    if len(blocks) != source.count('```cypher title='):
        raise AssertionError("Every lab block needs an adjacent output block")
    for title, script, expected in blocks:
        print(f"[{title}]")
        captured = io.StringIO()
        with redirect_stdout(captured):
            print_block(title, script)
        actual = captured.getvalue().strip()
        print(actual)
        if actual != expected.strip():
            raise AssertionError(f"{title}: output differs from index.mdx")
        print()


def print_block(title: str, script: str) -> None:
    printed_result = False
    # These fixed lab scripts contain no semicolons inside strings or comments.
    for statement in script.split(";"):
        if not statement.strip():
            continue
        try:
            rows = execute(statement.strip())
            if title in EXPECTED_ERRORS:
                raise AssertionError(f"{title}: expected {EXPECTED_ERRORS[title]}")
            if rows:
                printed_result = True
                print(" | ".join(rows[0]))
                for row in rows:
                    print(" | ".join(json.dumps(value) for value in row.values()))
        except CypherError as error:
            if error.code != EXPECTED_ERRORS.get(title):
                raise
            printed_result = True
            print(f"ERROR: {error.code}")
    if not printed_result:
        print("(no result rows)")


def plan() -> None:
    """Print the actual operator tree; run lab first to create its constraint."""
    result = request("EXPLAIN MERGE (c:CCMCustomer {id: 'c1'}) RETURN c.id AS id")
    def show(node: dict[str, Any], depth: int = 0) -> None:
        print("  " * depth + str(node["operatorType"]))
        for child in node.get("children", []):
            show(child, depth + 1)
    show(result["queryPlan"])


def exercise(exercise_id: str, path: Path) -> None:
    """Load a learner's QUERY declaration and run the selected exercise's bundled tests."""
    # Read only this lesson's fixed literal-block layout, not arbitrary YAML.
    source = (LESSON / "exercises.yaml").read_text()
    sections = re.split(r"(?m)^  - id: ", source)[1:]
    section = next((s for s in sections if s.splitlines()[0] == exercise_id), "")
    match = re.search(r"(?m)^    tests: \|\n((?:      .*\n|\n)+)", section)
    if match is None:
        raise ValueError(f"No bundled tests for exercise: {exercise_id}")
    namespace: dict[str, object] = {"__name__": "__exercise__"}
    exec(compile(path.read_text(), str(path), "exec"), namespace)
    if not isinstance(namespace.get("QUERY"), str):
        raise ValueError("The exercise file must define QUERY as a Cypher string")
    exec(compile(textwrap.dedent(match[1]), f"{exercise_id} tests", "exec"), namespace)
    tests = [(name, fn) for name, fn in namespace.items() if name.startswith("test_") and callable(fn)]
    if not tests:
        raise ValueError("The selected exercise has no test functions")
    failures = 0
    for name, test in tests:
        try:
            test()
        except Exception as error:
            failures += 1
            detail = getattr(error, "code", type(error).__name__)
            print(f"FAIL {name}: {detail}")
        else:
            print(f"PASS {name}")
    print(f"{len(tests) - failures} passed, {failures} failed")
    if failures:
        raise SystemExit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="action", required=True)
    subparsers.add_parser("lab", help="Reset lab data, run examples, and check printed outputs")
    subparsers.add_parser("plan", help="Print the customer MERGE plan after running lab")
    exercise_parser = subparsers.add_parser("exercise", help="Run database tests on a Python QUERY declaration")
    exercise_parser.add_argument("id", choices=["repair-customer-identity", "import-subscription"])
    exercise_parser.add_argument("file", type=Path)
    args = parser.parse_args()
    if args.action == "lab":
        laboratory()
    elif args.action == "plan":
        plan()
    else:
        exercise(args.id, args.file)


if __name__ == "__main__":
    main()
