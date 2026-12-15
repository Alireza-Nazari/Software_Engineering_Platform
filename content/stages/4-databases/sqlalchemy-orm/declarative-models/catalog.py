from sqlalchemy import CheckConstraint, String, create_engine, inspect, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column


class Base(DeclarativeBase):
    pass


class Product(Base):
    __tablename__ = "product"
    __table_args__ = (CheckConstraint("quantity >= 0", name="ck_product_quantity"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    sku: Mapped[str] = mapped_column(String(24), unique=True)
    quantity: Mapped[int] = mapped_column(default=0)


engine = create_engine("sqlite+pysqlite:///:memory:")
Base.metadata.create_all(engine)
with Session(engine) as session:
    product = Product(sku="PEN-1", quantity=4)
    session.add(product)
    session.flush()
    print("same object:", session.get(Product, product.id) is product)
    session.commit()
    print("expired:", inspect(product).expired)

with Session(engine) as session:
    result = session.scalars(select(Product).where(Product.sku == "PEN-1")).one()
    print("stored:", result.id, result.sku, result.quantity)

try:
    with Session(engine) as session, session.begin():
        session.add(Product(sku="PEN-1", quantity=1))
except IntegrityError:
    print("duplicate rejected")

try:
    with Session(engine) as session, session.begin():
        session.add(Product(sku="BAD-1", quantity=-1))
except IntegrityError:
    print("negative quantity rejected")

with engine.connect() as connection:
    plan = connection.execute(
        text("EXPLAIN QUERY PLAN SELECT id FROM product WHERE sku = :sku"),
        {"sku": "PEN-1"},
    )
    print(plan.one()[3])
engine.dispose()
