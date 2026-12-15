"""Exercise the revision's operations against a fresh, in-memory SQLite fixture."""

from alembic.migration import MigrationContext
from alembic.operations import Operations
import sqlalchemy as sa

import status_revision


def check_rejected_inputs(engine: sa.Engine) -> None:
    read_orders = sa.text("SELECT id, status FROM orders ORDER BY id")
    for bad_status in (None, "mystery", "NEW", ""):
        with engine.begin() as connection:
            connection.execute(
                sa.text("UPDATE orders SET status = :value WHERE id = 4"),
                {"value": bad_status},
            )
            before = connection.execute(read_orders).all()
        try:
            with engine.begin() as connection:
                context = MigrationContext.configure(connection)
                with Operations.context(context):
                    status_revision.upgrade()
        except ValueError as error:
            assert str(error) == "unexpected order status"
        else:
            raise AssertionError("invalid status accepted")
        with engine.connect() as connection:
            assert connection.execute(read_orders).all() == before
    with engine.begin() as connection:
        connection.execute(sa.text("UPDATE orders SET status = 'pending' WHERE id = 4"))
    print("rejected invalid fixtures:", 4)


def main() -> None:
    engine = sa.create_engine("sqlite://", connect_args={"autocommit": False})
    read_orders = sa.text("SELECT id, status FROM orders ORDER BY id")
    with engine.begin() as connection:
        connection.execute(
            sa.text("CREATE TABLE orders (id INTEGER PRIMARY KEY, status TEXT)")
        )
        connection.execute(
            sa.text("INSERT INTO orders VALUES (:id, :status)"),
            [
                {"id": 1, "status": "new"},
                {"id": 2, "status": "queued"},
                {"id": 3, "status": "shipped"},
                {"id": 4, "status": "pending"},
            ],
        )
        original = connection.execute(read_orders).all()

    check_rejected_inputs(engine)
    try:
        with engine.begin() as connection:
            context = MigrationContext.configure(connection)
            with Operations.context(context):
                status_revision.upgrade()
                raise RuntimeError("simulated failure after upgrade")
    except RuntimeError as error:
        assert str(error) == "simulated failure after upgrade"
        print("failure:", error)
    with engine.connect() as connection:
        restored = connection.execute(read_orders).all()
        assert restored == original
        print("rollback preserved rows:", restored == original)

    with engine.begin() as connection:
        context = MigrationContext.configure(connection)
        with Operations.context(context):
            status_revision.upgrade()
            first = connection.execute(read_orders).all()

    # The first conversion has committed before this retry starts.
    with engine.begin() as connection:
        context = MigrationContext.configure(connection)
        with Operations.context(context):
            status_revision.upgrade()
            second = connection.execute(read_orders).all()
    assert first == second
    print("after:", [tuple(row) for row in first])
    print("retry after commit unchanged:", first == second)

    with engine.connect() as connection:
        committed = connection.execute(read_orders).all()
        assert committed == second
        print("committed rows:", len(committed))
    try:
        status_revision.downgrade()
    except RuntimeError as error:
        assert str(error) == "Cannot recover new versus queued from pending"
        print("downgrade:", error)
    else:
        raise AssertionError("lossy downgrade unexpectedly succeeded")
    engine.dispose()


if __name__ == "__main__":
    main()
