"""Compare a deliberately escaped Result with values read inside a callback."""

import os

from neo4j import GraphDatabase, ManagedTransaction, Result
from neo4j.exceptions import ResultConsumedError


def escaped_code(tx: ManagedTransaction) -> Result:
    # Deliberate bug: the caller cannot read this after the callback commits.
    return tx.run("RETURN $code AS code", code="graph-basics")


def saved_code(tx: ManagedTransaction) -> list[str]:
    result = tx.run("RETURN $code AS code", code="graph-basics")
    codes: list[str] = []
    for record in result:
        code = record["code"]
        if not isinstance(code, str):
            raise TypeError("Expected a course code string")
        codes.append(code)
    return codes


def main() -> None:
    with GraphDatabase.driver(
        os.environ["NEO4J_URI"],
        auth=(os.environ["NEO4J_USER"], os.environ["NEO4J_PASSWORD"]),
    ) as driver:
        with driver.session(
            database=os.environ.get("NEO4J_DATABASE", "neo4j")
        ) as session:
            escaped = session.execute_read(escaped_code)
            print(f"Result closed: {escaped.closed()}")
            try:
                print(list(escaped))
            except ResultConsumedError as error:
                print(type(error).__name__)
            saved = session.execute_read(saved_code)
        print(saved)


if __name__ == "__main__":
    main()
