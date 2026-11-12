"""Map an already authenticated provider identity to an application user."""

import sqlite3
from contextlib import closing
from pathlib import Path
from uuid import uuid4


def local_user(database: str | Path, namespace: str, subject: str) -> str:
    if not namespace or not subject:
        raise ValueError("An identity needs a namespace and subject")
    with closing(sqlite3.connect(database)) as connection, connection:
        connection.execute(
            "CREATE TABLE IF NOT EXISTS identities ("
            "namespace TEXT NOT NULL, subject TEXT NOT NULL, "
            "user_id TEXT NOT NULL, PRIMARY KEY (namespace, subject))"
        )
        connection.execute(
            "INSERT INTO identities VALUES (?, ?, ?) "
            "ON CONFLICT (namespace, subject) DO NOTHING",
            (namespace, subject, uuid4().hex),
        )
        row = connection.execute(
            "SELECT user_id FROM identities WHERE namespace = ? AND subject = ?",
            (namespace, subject),
        ).fetchone()
        assert row is not None
        return str(row[0])
