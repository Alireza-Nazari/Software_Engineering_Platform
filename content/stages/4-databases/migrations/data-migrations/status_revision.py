"""Consolidate legacy order statuses; run with alembic_lab.py for this lesson."""

from alembic import op
import sqlalchemy as sa

revision = "status_v2"
down_revision = None  # Standalone fixture; use the generated parent in a real project.
branch_labels = None
depends_on = None


def upgrade() -> None:
    connection = op.get_bind()
    invalid = connection.execute(
        sa.text(
            "SELECT COUNT(*) FROM orders WHERE status IS NULL "
            "OR status NOT IN ('new', 'queued', 'pending', 'shipped')"
        )
    ).scalar_one()
    if invalid:
        raise ValueError("unexpected order status")

    before = connection.execute(
        sa.text("SELECT id, status FROM orders ORDER BY id")
    ).all()
    expected = [
        (order_id, "pending" if status in ("new", "queued") else status)
        for order_id, status in before
    ]
    connection.execute(
        sa.text("UPDATE orders SET status = :target WHERE status IN (:a, :b)"),
        {"target": "pending", "a": "new", "b": "queued"},
    )
    after = [
        tuple(row)
        for row in connection.execute(
            sa.text("SELECT id, status FROM orders ORDER BY id")
        )
    ]
    if after != expected:
        raise ValueError("order validation failed")


def downgrade() -> None:
    raise RuntimeError("Cannot recover new versus queued from pending")
