"""Create the lesson's disposable Alembic project in a new directory.

Usage: python bootstrap_lab.py /path/to/new/project
Requires Alembic 1.20.1 and SQLAlchemy 2.1.10. Never targets a service.
"""

from pathlib import Path
import sys
from textwrap import dedent

import alembic


FILES = {
    "alembic.ini": """
        [alembic]
        script_location = %(here)s/migrations
        prepend_sys_path = %(here)s
        path_separator = os
        sqlalchemy.url = sqlite:///lesson.db
    """,
    "models.py": '''
        import sqlalchemy as sa

        metadata = sa.MetaData()
        customer = sa.Table(
            "customer", metadata,
            sa.Column("id", sa.Integer, primary_key=True),
            sa.Column("name", sa.String(40), nullable=False),
            sa.Column("nickname", sa.String(40), nullable=True),
        )
        sa.Index("ix_customer_name", customer.c.name)
    ''',
    "audit_model.txt": '''

        audit = sa.Table(
            "audit", metadata,
            sa.Column("id", sa.Integer, primary_key=True),
            sa.Column("customer_id", sa.Integer,
                      sa.ForeignKey("customer.id", name="fk_audit_customer"),
                      nullable=False),
        )
    ''',
    "migrations/env.py": '''
        from alembic import context
        import sqlalchemy as sa
        from sqlalchemy.engine import Connection
        from models import metadata

        config = context.config
        target_metadata = metadata
        database_url = config.get_main_option("sqlalchemy.url")
        if database_url is None:
            raise RuntimeError("Set sqlalchemy.url in alembic.ini")

        def run_online(connection: Connection) -> None:
            context.configure(
                connection=connection,
                target_metadata=target_metadata,
                compare_type=True,
                compare_server_default=False,
            )
            with context.begin_transaction():
                context.run_migrations()

        if context.is_offline_mode():
            context.configure(
                url=database_url,
                target_metadata=target_metadata,
                literal_binds=True,
            )
            with context.begin_transaction():
                context.run_migrations()
        elif "connection" in config.attributes:
            run_online(config.attributes["connection"])
        else:
            engine = sa.create_engine(database_url)
            with engine.connect() as connection:
                connection.exec_driver_sql("PRAGMA foreign_keys=ON")
                connection.commit()
                run_online(connection)
            engine.dispose()
    ''',
    "migrations/versions/a100_customer.py": '''
        """Create customer before nickname exists."""
        from alembic import op
        import sqlalchemy as sa

        revision = "a100"
        down_revision = None
        branch_labels = None
        depends_on = None

        def upgrade() -> None:
            op.create_table(
                "customer",
                sa.Column("id", sa.Integer, primary_key=True),
                sa.Column("name", sa.String(40), nullable=False),
            )
            op.create_index("ix_customer_name", "customer", ["name"])

        def downgrade() -> None:
            op.drop_index("ix_customer_name", table_name="customer")
            op.drop_table("customer")
    ''',
    "audit_revision.py": '''
        """Independent colleague's revision, also based on a100."""
        from alembic import op
        import sqlalchemy as sa

        revision = "c200"
        down_revision = "a100"
        branch_labels = None
        depends_on = None

        def upgrade() -> None:
            op.create_table(
                "audit",
                sa.Column("id", sa.Integer, primary_key=True),
                sa.Column("customer_id", sa.Integer, nullable=False),
                sa.ForeignKeyConstraint(
                    ["customer_id"], ["customer.id"], name="fk_audit_customer"
                ),
            )

        def downgrade() -> None:
            op.drop_table("audit")
    ''',
    "inspect_db.py": '''
        import sqlalchemy as sa

        engine = sa.create_engine("sqlite:///lesson.db")
        with engine.connect() as connection:
            inspector = sa.inspect(connection)
            print("customer columns:",
                  [column["name"] for column in inspector.get_columns("customer")])
            print("version rows:", list(connection.execute(sa.text(
                "SELECT version_num FROM alembic_version ORDER BY version_num"
            )).scalars()))
            print("customers:", [tuple(row) for row in connection.execute(sa.text(
                "SELECT id, name FROM customer ORDER BY id"
            ))])
        engine.dispose()
    ''',
    "seed.py": '''
        import sqlalchemy as sa

        engine = sa.create_engine("sqlite:///lesson.db")
        with engine.begin() as connection:
            connection.execute(sa.text(
                "INSERT INTO customer (id, name) VALUES (:id, :name)"
            ), {"id": 1, "name": "Mina"})
        engine.dispose()
        print("seeded customer 1")
    ''',
    "rehearse.py": '''
        """Exercise the real revisions from five independent starting states."""
        from alembic import command
        from alembic.autogenerate import produce_migrations
        from alembic.config import Config
        from alembic.runtime.migration import MigrationContext
        import sqlalchemy as sa
        from models import metadata

        starts = (
            ("empty", ()),
            ("a100", ("a100",)),
            ("b200", ("b200",)),
            ("c200", ("c200",)),
            ("both", ("b200", "c200")),
        )
        for label, revisions in starts:
            engine = sa.create_engine("sqlite://")
            with engine.connect() as connection:
                connection.exec_driver_sql("PRAGMA foreign_keys=ON")
                connection.commit()
                assert connection.scalar(sa.text("PRAGMA foreign_keys")) == 1
                config = Config("alembic.ini")
                config.attributes["connection"] = connection
                for revision in revisions:
                    command.upgrade(config, revision)
                if revisions:
                    connection.execute(sa.text(
                        "INSERT INTO customer (id, name) VALUES (7, 'Laleh')"
                    ))
                if "b200" in revisions:
                    connection.execute(sa.text(
                        "UPDATE customer SET nickname = 'Lali' WHERE id = 7"
                    ))
                if "c200" in revisions:
                    connection.execute(sa.text(
                        "INSERT INTO audit (id, customer_id) VALUES (2, 7)"
                    ))
                # Represent a committed, previously deployed starting state.
                connection.commit()
                command.upgrade(config, "m300")
                inspector = sa.inspect(connection)
                assert {"customer", "audit"} <= set(inspector.get_table_names())
                columns = {c["name"]: c for c in inspector.get_columns("customer")}
                assert set(columns) == {"id", "name", "nickname"}
                assert columns["nickname"]["nullable"] is True
                assert columns["name"]["nullable"] is False
                assert inspector.get_pk_constraint("customer")["constrained_columns"] == ["id"]
                assert any(
                    index["name"] == "ix_customer_name" and index["column_names"] == ["name"]
                    for index in inspector.get_indexes("customer")
                )
                foreign_keys = inspector.get_foreign_keys("audit")
                assert len(foreign_keys) == 1
                assert foreign_keys[0]["name"] == "fk_audit_customer"
                assert foreign_keys[0]["constrained_columns"] == ["customer_id"]
                assert foreign_keys[0]["referred_table"] == "customer"
                assert foreign_keys[0]["referred_columns"] == ["id"]
                context = MigrationContext.configure(connection)
                assert context.get_current_heads() == ("m300",)
                remaining = produce_migrations(context, metadata)
                assert remaining.upgrade_ops is not None
                assert remaining.upgrade_ops.is_empty()
                if revisions:
                    assert connection.scalar(sa.text(
                        "SELECT name FROM customer WHERE id = 7"
                    )) == "Laleh"
                    assert connection.scalar(sa.text(
                        "SELECT nickname FROM customer WHERE id = 7"
                    )) == ("Lali" if "b200" in revisions else None)
                if "c200" in revisions:
                    assert connection.execute(sa.text(
                        "SELECT id, customer_id FROM audit"
                    )).all() == [(2, 7)]
                try:
                    connection.execute(sa.text(
                        "INSERT INTO audit (id, customer_id) VALUES (99, 999)"
                    ))
                except sa.exc.IntegrityError:
                    pass
                else:
                    raise AssertionError("audit accepted a missing customer")
                connection.commit()
                print(f"{label} -> m300: schema and data OK")
            engine.dispose()
    ''',
}


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python bootstrap_lab.py NEW_DIRECTORY")
    destination = Path(sys.argv[1]).resolve()
    destination.mkdir(parents=True, exist_ok=False)
    for relative, source in FILES.items():
        path = destination / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(dedent(source).lstrip("\n"), encoding="utf-8")
    template = Path(alembic.__file__).parent / "templates/generic/script.py.mako"
    (destination / "migrations/script.py.mako").write_text(
        template.read_text(encoding="utf-8"), encoding="utf-8"
    )
    print("Created project: a100 baseline; model requests nickname.")


if __name__ == "__main__":
    main()
