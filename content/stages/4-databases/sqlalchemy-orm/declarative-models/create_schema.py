from sqlalchemy import String, create_engine, inspect
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Product(Base):
    __tablename__ = "product"

    id: Mapped[int] = mapped_column(primary_key=True)
    sku: Mapped[str] = mapped_column(String(24), unique=True)
    description: Mapped[str | None]


engine = create_engine("sqlite+pysqlite:///:memory:")
print("before:", inspect(engine).get_table_names())
Base.metadata.create_all(engine)
Base.metadata.create_all(engine)
print("after:", inspect(engine).get_table_names())
for column in inspect(engine).get_columns("product"):
    print(column["name"], column["type"], column["nullable"])


class NextBase(DeclarativeBase):
    pass


class NextProduct(NextBase):
    __tablename__ = "product"

    id: Mapped[int] = mapped_column(primary_key=True)
    sku: Mapped[str] = mapped_column(String(24), unique=True)
    description: Mapped[str | None]
    supplier_code: Mapped[str | None]


# A separate metadata collection represents the next release's declaration.
NextBase.metadata.create_all(engine)
print("next metadata:", list(inspect(NextProduct).columns.keys()))
print("installed:", [c["name"] for c in inspect(engine).get_columns("product")])
engine.dispose()
