"""Shared, executable models for the relationships lesson."""

from __future__ import annotations

from sqlalchemy import Column, ForeignKey, Table, create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import (
    DeclarativeBase,
    Mapped,
    configure_mappers,
    mapped_column,
    relationship,
)


class Base(DeclarativeBase):
    pass


task_tag = Table(
    "task_tag",
    Base.metadata,
    Column("task_id", ForeignKey("task.id"), primary_key=True),
    Column("tag_id", ForeignKey("tag.id"), primary_key=True),
)


class Project(Base):
    __tablename__ = "project"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    tasks: Mapped[list[Task]] = relationship(
        back_populates="project", cascade="all, delete-orphan", order_by="Task.id"
    )
    details: Mapped[ProjectDetails | None] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )


class Task(Base):
    __tablename__ = "task"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str]
    project_id: Mapped[int] = mapped_column(ForeignKey("project.id"), index=True)
    project: Mapped[Project] = relationship(back_populates="tasks")
    tags: Mapped[list[Tag]] = relationship(
        secondary=task_tag, back_populates="tasks", order_by="Tag.id"
    )


class Tag(Base):
    __tablename__ = "tag"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(unique=True)
    tasks: Mapped[list[Task]] = relationship(
        secondary=task_tag, back_populates="tags", order_by="Task.id"
    )


class ProjectDetails(Base):
    __tablename__ = "project_details"

    id: Mapped[int] = mapped_column(primary_key=True)
    summary: Mapped[str]
    project_id: Mapped[int] = mapped_column(ForeignKey("project.id"), unique=True)
    project: Mapped[Project] = relationship(back_populates="details")


def make_engine() -> Engine:
    """Use one sequential, in-memory SQLite connection for these local labs."""
    engine = create_engine("sqlite+pysqlite:///:memory:")
    with engine.connect() as connection:
        connection.exec_driver_sql("PRAGMA foreign_keys=ON")
    Base.metadata.create_all(engine)
    return engine


if __name__ == "__main__":
    configure_mappers()
    print("Mappings configured:", ", ".join(sorted(Base.metadata.tables)))
