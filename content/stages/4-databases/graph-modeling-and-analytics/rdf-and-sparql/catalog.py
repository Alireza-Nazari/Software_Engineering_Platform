"""Small, local RDF 1.1 and SPARQL 1.1 lab; requires RDFLib 7.6.0."""

from argparse import ArgumentParser

from rdflib import Graph, Literal, Namespace, URIRef
from rdflib.plugins.sparql import prepareQuery
from rdflib.plugins.sparql.parserutils import CompValue
from rdflib.query import ResultRow
from rdflib.term import Identifier

EX = Namespace("https://example.org/catalog/")

DATA = """
@prefix ex: <https://example.org/catalog/> .
ex:book1 a ex:Book ; ex:title "Graph Trails" ; ex:author ex:ada ;
    ex:year 2024 .
ex:book2 a ex:Book ; ex:title "Quiet Queries" ; ex:author ex:ada .
ex:ada ex:name "Ada" .
"""

JOIN = """
PREFIX ex: <https://example.org/catalog/>
SELECT ?title ?name WHERE {
    ?book ex:title ?title .
    ?book ex:author ?author .
    ?author ex:name ?name .
}
ORDER BY ?title ?name
"""

OPTIONAL = """
PREFIX ex: <https://example.org/catalog/>
SELECT ?title ?year WHERE {
    ?book ex:title ?title .
    OPTIONAL { ?book ex:year ?year . }
}
ORDER BY ?title ?year
"""

RECENT = """
PREFIX ex: <https://example.org/catalog/>
SELECT ?title ?year WHERE {
    ?book ex:title ?title .
    OPTIONAL {
        ?book ex:year ?year .
        FILTER(?year >= 2020)
    }
}
ORDER BY ?title ?year
"""

LOOKUP = """
PREFIX ex: <https://example.org/catalog/>
SELECT ?title WHERE {
    ?book ex:author ?author .
    ?book ex:title ?title .
}
ORDER BY ?title
"""

TITLES = """
PREFIX ex: <https://example.org/catalog/>
SELECT ?title WHERE { ?book ex:title ?title . }
ORDER BY ?title
"""

REQUIRED = """
PREFIX ex: <https://example.org/catalog/>
SELECT ?title ?year WHERE {
    ?book ex:title ?title .
    ?book ex:year ?year .
}
ORDER BY ?title ?year
"""

OUTSIDE = """
PREFIX ex: <https://example.org/catalog/>
SELECT ?title ?year WHERE {
    ?book ex:title ?title .
    OPTIONAL { ?book ex:year ?year . }
    FILTER(?year >= 2020)
}
ORDER BY ?title ?year
"""


def load_graph() -> Graph:
    return Graph().parse(data=DATA, format="turtle")


def rows(graph: Graph, query: str,
         bindings: dict[str, Identifier] | None = None) -> list[str]:
    result = graph.query(query, initBindings=bindings)
    if result.type != "SELECT":
        raise ValueError("rows accepts SELECT queries only")
    formatted: list[str] = []
    for row in result:
        # RDFLib also supports boolean and triple results; narrow to SELECT rows.
        assert isinstance(row, ResultRow)
        formatted.append(" | ".join(
            "unbound" if value is None else str(value) for value in row
        ))
    return formatted


def titles_by_author(graph: Graph, author: URIRef) -> list[str]:
    return rows(graph, LOOKUP, {"author": author})


def lookup_demo() -> None:
    graph = load_graph()
    # A different person with the same name must not enter Ada's results.
    graph.add((EX.other, EX.name, Literal("Ada")))
    graph.add((EX.book3, EX.author, EX.other))
    graph.add((EX.book3, EX.title, Literal("Other Stories")))
    expected = ["Graph Trails", "Quiet Queries"]
    assert titles_by_author(graph, EX.ada) == expected
    assert titles_by_author(graph, EX.other) == ["Other Stories"]
    assert titles_by_author(graph, EX.missing) == []
    print("\n".join(titles_by_author(graph, EX.ada)))
    print("identity regression checks: passed")


def inspect_plan() -> None:
    node: CompValue | None = prepareQuery(TITLES).algebra
    while node is not None:
        print(node.name)
        node = node["p"] if "p" in node else None
    store = type(load_graph().store)
    print(f"store: {store.__module__}.{store.__name__}")


def main() -> None:
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("example", choices=[
        "minimal", "join", "optional", "debug", "recent", "lookup", "plan"
    ])
    args = parser.parse_args()
    graph = load_graph()

    if args.example == "minimal":
        print("triples:", len(graph))
        print("IRI link:", (EX.book1, EX.author, EX.ada) in graph)
        print("text link:", (EX.book1, EX.author, Literal("Ada")) in graph)
        print("integer year:", (EX.book1, EX.year, Literal(2024)) in graph)
        print("string year:", (EX.book1, EX.year, Literal("2024")) in graph)
        graph.add((EX.book1, EX.author, EX.ada))
        print("after adding the same triple:", len(graph))
    elif args.example == "join":
        print("\n".join(rows(graph, JOIN)))
    elif args.example == "optional":
        print("\n".join(rows(graph, OPTIONAL)))
    elif args.example == "debug":
        print("titles:", len(rows(graph, TITLES)))
        print("required:", len(rows(graph, REQUIRED)))
        print("optional:", len(rows(graph, OPTIONAL)))
        print("outside filter:", len(rows(graph, OUTSIDE)))
        print("inside filter:", len(rows(graph, RECENT)))
    elif args.example == "recent":
        print("\n".join(rows(graph, RECENT)))
    elif args.example == "lookup":
        lookup_demo()
    else:
        inspect_plan()


if __name__ == "__main__":
    main()
