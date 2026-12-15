from sqlalchemy import create_engine, insert, inspect, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class BrokenNote(Base):
    __tablename__ = "broken_note"

    id: Mapped[int] = mapped_column(primary_key=True)
    body: Mapped[str | None] = mapped_column(nullable=False)  # BUG


class Note(Base):
    __tablename__ = "note"

    id: Mapped[int] = mapped_column(primary_key=True)
    body: Mapped[str | None]


engine = create_engine("sqlite+pysqlite:///:memory:")
Base.metadata.create_all(engine)
print("broken metadata:", BrokenNote.__table__.c.body.nullable)
print("broken database:", inspect(engine).get_columns("broken_note")[1]["nullable"])
try:
    with engine.begin() as connection:
        connection.execute(insert(BrokenNote).values(body=None))
except IntegrityError:
    print("NULL rejected")

with engine.begin() as connection:
    connection.execute(insert(Note).values(body=None))
    print("fixed database:", connection.execute(select(Note.body)).scalar_one())
engine.dispose()
