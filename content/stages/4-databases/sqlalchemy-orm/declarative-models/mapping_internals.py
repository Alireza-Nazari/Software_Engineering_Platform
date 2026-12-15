from sqlalchemy import String, inspect, select
from sqlalchemy.dialects import sqlite
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Product(Base):
    __tablename__ = "product"

    id: Mapped[int] = mapped_column(primary_key=True)
    sku: Mapped[str] = mapped_column("product_code", String(24), unique=True)


product = Product(sku="PEN-1")
state = inspect(product)
assert state is not None
print("class attribute:", type(Product.sku).__name__)
print("instance value:", product.sku)
print("column name:", inspect(Product).columns.sku.name)
print("pending values:", list(state.attrs.sku.history.added))
statement = select(Product.sku).where(Product.sku == "PEN-1")
compiled = statement.compile(dialect=sqlite.dialect())
print("SQL:", " ".join(str(compiled).split()))
print("parameters:", compiled.params)
