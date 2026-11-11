"""A bounded task-list query, using only Python 3.13's standard library."""

import json
import re
import sqlite3
from urllib.parse import parse_qs

PUBLIC = {"id": "id", "title": "title", "status": "status", "priority": "priority"}
SORTABLE = {"id": "id", "priority": "priority"}
PARAMETERS = {"status", "priority_min", "sort", "fields"}


def list_tasks(db: sqlite3.Connection, tenant: int, query: str) -> list[dict[str, object]]:
    if len(query) > 512:
        raise ValueError("query is too long")
    params = parse_qs(query, keep_blank_values=True, strict_parsing=True, max_num_fields=4)
    for name, query_values in params.items():
        if name not in PARAMETERS:
            raise ValueError("unknown parameter")
        if len(query_values) != 1 or query_values[0] == "":
            raise ValueError("parameters must occur once and be nonempty")
    options = {name: values[0] for name, values in params.items()}

    # Tenant scope comes from the authenticated caller, never from the query string.
    predicates = ["tenant_id = ?"]
    values: list[int | str] = [tenant]
    if "status" in options:
        status = options["status"]
        if status not in {"open", "closed"}:
            raise ValueError("status must be open or closed")
        predicates.append("status = ?")
        values.append(status)
    if "priority_min" in options:
        minimum = options["priority_min"]
        if re.fullmatch(r"[1-5]", minimum) is None:
            raise ValueError("priority_min must be an integer from 1 to 5")
        predicates.append("priority >= ?")
        values.append(int(minimum))

    order = []
    seen: set[str] = set()
    for term in options.get("sort", "-priority,id").split(","):
        descending = term.startswith("-")
        name = term[1:] if descending else term
        if name not in SORTABLE or name in seen:
            raise ValueError("sort supports distinct id and priority fields")
        seen.add(name)
        direction = "DESC" if descending else "ASC"
        order.append(f"{SORTABLE[name]} {direction}")
    if "id" not in seen:
        order.append("id ASC")

    requested = options.get("fields", "id,title,status,priority").split(",")
    if len(set(requested)) != len(requested) or any(name not in PUBLIC for name in requested):
        raise ValueError("fields must be distinct public field names")
    fields = ["id"] + [name for name in requested if name != "id"]

    # SQL structure comes only from fixed maps; client values use placeholders.
    # Ruff's S608 cannot see that, so the noqa comment records why it is safe.
    sql = (
        "SELECT " + ", ".join(PUBLIC[name] for name in fields)  # noqa: S608 (fixed maps)
        + " FROM tasks WHERE " + " AND ".join(predicates)
        + " ORDER BY " + ", ".join(order) + " LIMIT 2"
    )
    rows = db.execute(sql, values).fetchall()
    return [dict(zip(fields, row, strict=True)) for row in rows]


def main() -> None:
    db = sqlite3.connect(":memory:")
    try:
        db.execute("""CREATE TABLE tasks (
            id INTEGER PRIMARY KEY, tenant_id INTEGER NOT NULL,
            title TEXT NOT NULL, status TEXT NOT NULL, priority INTEGER NOT NULL
        )""")
        db.executemany("INSERT INTO tasks VALUES (?, ?, ?, ?, ?)", [
            (1, 7, "Patch login", "open", 3),
            (2, 7, "Update docs", "closed", 5),
            (3, 7, "Fix checkout", "open", 5),
            (4, 8, "Private task", "open", 5),
            (5, 7, "Add tests", "open", 5),
        ])
        queries = [
            "status=open&sort=-priority,id&fields=title",
            "status=closed&priority_min=5&fields=id,title",
            "status=closed&priority_min=5&fields=tenant_id",
            "sort=priority;DROP TABLE tasks",
            "fields=title,tenant_id--",
        ]
        for query in queries:
            try:
                print(200, json.dumps({"data": list_tasks(db, 7, query)}))
            except ValueError as error:
                print(400, json.dumps({"error": str(error)}))
        count = db.execute("SELECT COUNT(*) FROM tasks").fetchone()[0]
        print("tasks still stored:", count)
    finally:
        db.close()


if __name__ == "__main__":
    main()
