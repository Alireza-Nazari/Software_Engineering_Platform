from sqlalchemy import create_engine, func, select, text
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column


class Base(DeclarativeBase):
    pass


class Stock(Base):
    __tablename__ = "stock"

    id: Mapped[int] = mapped_column(primary_key=True)
    quantity: Mapped[int] = mapped_column(default=0)
    source: Mapped[str] = mapped_column(server_default=text("'manual'"))


engine = create_engine("sqlite+pysqlite:///:memory:")
Base.metadata.create_all(engine)
stock = Stock()
print("before insert:", stock.quantity, stock.source)
with Session(engine) as session:
    session.add(stock)
    session.flush()
    print("after insert:", stock.quantity, stock.source)
    session.rollback()
with engine.connect() as connection:
    print("rows after rollback:", connection.scalar(select(func.count()).select_from(Stock)))
    connection.execute(text("INSERT INTO stock (quantity) VALUES (:quantity)"), {"quantity": 5})
    print("raw SQL default:", connection.execute(text("SELECT source FROM stock")).scalar_one())
engine.dispose()
