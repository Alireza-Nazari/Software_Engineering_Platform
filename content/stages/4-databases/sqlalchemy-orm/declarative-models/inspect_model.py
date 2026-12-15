from typing import ClassVar

from sqlalchemy import String, inspect
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Product(Base):
    __tablename__ = "product"

    id: Mapped[int] = mapped_column(primary_key=True)
    sku: Mapped[str] = mapped_column(String(24), unique=True)
    description: Mapped[str | None]
    display_group: ClassVar[str] = "catalog"


product = Product(sku="PEN-1", description=None)
print(product.sku, product.description)
print(sorted(Base.metadata.tables))
print(list(inspect(Product).columns.keys()))
print([column.name for column in inspect(Product).primary_key])
