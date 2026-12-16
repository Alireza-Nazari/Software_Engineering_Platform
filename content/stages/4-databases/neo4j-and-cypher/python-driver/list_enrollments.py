"""Read a bounded enrollment list and return ordinary Python strings."""

import os

from neo4j import GraphDatabase, ManagedTransaction, unit_of_work


@unit_of_work(timeout=5.0)
def course_codes(tx: ManagedTransaction, learner_id: str) -> list[str]:
    result = tx.run(
        "MATCH (:DriverLearner {id: $id})-[:ENROLLED]->(c:DriverCourse) "
        "RETURN DISTINCT c.code AS code ORDER BY code LIMIT $limit",
        id=learner_id,
        limit=25,
    )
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
        driver.verify_connectivity()
        with driver.session(
            database=os.environ.get("NEO4J_DATABASE", "neo4j"), fetch_size=100
        ) as session:
            codes = session.execute_read(course_codes, "learner-1")
        print(codes)


if __name__ == "__main__":
    main()
