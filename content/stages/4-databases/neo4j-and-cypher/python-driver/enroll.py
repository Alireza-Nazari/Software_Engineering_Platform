"""Create the lesson constraints, then save an enrollment atomically."""

import os

from neo4j import GraphDatabase, ManagedTransaction, unit_of_work


@unit_of_work(timeout=5.0)
def enroll(
    tx: ManagedTransaction, learner_id: str, name: str, course_code: str
) -> str:
    tx.run(
        "MERGE (p:DriverLearner {id: $id}) SET p.name = $name",
        id=learner_id,
        name=name,
    ).consume()
    result = tx.run(
        "MATCH (p:DriverLearner {id: $id}) "
        "MERGE (c:DriverCourse {code: $code}) "
        "MERGE (p)-[:ENROLLED]->(c) RETURN c.code AS code",
        id=learner_id,
        code=course_code,
    )
    record = result.single(strict=True)
    assert record is not None
    code = record["code"]
    if not isinstance(code, str):
        raise TypeError("Expected a course code string")
    return code


def main() -> None:
    database = os.environ.get("NEO4J_DATABASE", "neo4j")
    with GraphDatabase.driver(
        os.environ["NEO4J_URI"],
        auth=(os.environ["NEO4J_USER"], os.environ["NEO4J_PASSWORD"]),
    ) as driver:
        driver.verify_connectivity()
        for statement in (
            "CREATE CONSTRAINT driver_learner_id IF NOT EXISTS "
            "FOR (p:DriverLearner) REQUIRE p.id IS UNIQUE",
            "CREATE CONSTRAINT driver_course_code IF NOT EXISTS "
            "FOR (c:DriverCourse) REQUIRE c.code IS UNIQUE",
        ):
            driver.execute_query(statement, database_=database)
        with driver.session(database=database) as session:
            code = session.execute_write(enroll, "learner-1", "Ada", "graph-basics")
        print(f"Saved enrollment: {code}")


if __name__ == "__main__":
    main()
