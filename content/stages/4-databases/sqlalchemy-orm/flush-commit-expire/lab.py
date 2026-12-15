"""Shared models for the flush/commit/expiration lesson (SQLAlchemy 2.x)."""

from sqlalchemy import ForeignKey, String, create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Product(Base):
    __tablename__ = "product"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)


class Audit(Base):
    __tablename__ = "audit"

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("product.id"))
    action: Mapped[str] = mapped_column(String(80))


def fresh_engine() -> Engine:
    """Create a fresh single-threaded lab database with foreign keys enforced.

    SQLite's in-memory pool reuses this thread's connection, so the one-time
    PRAGMA covers these examples. A production pool needs setup per connection.
    """
    engine = create_engine("sqlite+pysqlite:///:memory:")
    with engine.connect() as connection:
        connection.exec_driver_sql("PRAGMA foreign_keys=ON")
    Base.metadata.create_all(engine)
    return engine
