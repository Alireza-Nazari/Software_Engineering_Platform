"""Small, disposable database used by the session lesson and its exercises."""

from sqlalchemy import ForeignKey, create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Member(Base):
    __tablename__ = "member"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(unique=True)
    awards: Mapped[list["Award"]] = relationship(back_populates="member")


class Award(Base):
    __tablename__ = "award"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("member.id"))
    label: Mapped[str]
    member: Mapped[Member] = relationship(back_populates="awards")


def make_engine() -> Engine:
    # Python 3.13: SELECT participates in a database transaction too.
    engine = create_engine(
        "sqlite+pysqlite:///:memory:", connect_args={"autocommit": False}
    )
    Base.metadata.create_all(engine)
    return engine
