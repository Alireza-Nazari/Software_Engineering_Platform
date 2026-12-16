"""Check a configured Neo4j connection without changing graph data."""

import os

from neo4j import GraphDatabase


def main() -> None:
    with GraphDatabase.driver(
        os.environ["NEO4J_URI"],
        auth=(os.environ["NEO4J_USER"], os.environ["NEO4J_PASSWORD"]),
    ) as driver:
        driver.verify_connectivity()
        records, summary, keys = driver.execute_query(
            "RETURN $value AS value",
            parameters_={"value": 42},
            database_=os.environ.get("NEO4J_DATABASE", "neo4j"),
            routing_="r",
        )
        print(records[0]["value"])
        print(keys)
        print(summary.counters.contains_updates)


if __name__ == "__main__":
    main()
