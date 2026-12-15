"""Local SQLAlchemy 2.0 async lab. Each command uses a fresh in-memory database."""

from __future__ import annotations

import argparse
import asyncio
from collections.abc import Sequence
from typing import Any
from uuid import uuid4

from aiosqlite import Connection as SQLiteConnection
from sqlalchemy import ForeignKey, event, func, inspect, select
from sqlalchemy.exc import IntegrityError, MissingGreenlet
from sqlalchemy.ext.asyncio import (
    AsyncAttrs,
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.ext.hybrid import hybrid_property
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, selectinload
from sqlalchemy.pool import AsyncAdaptedQueuePool


class Base(AsyncAttrs, DeclarativeBase):
    pass


class Project(Base):
    __tablename__ = "project"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(unique=True)
    tasks: Mapped[list[Task]] = relationship(back_populates="project", order_by="Task.id")


class Task(Base):
    __tablename__ = "task"

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("project.id"), index=True)
    title: Mapped[str]
    estimate: Mapped[int] = mapped_column(default=3)
    spent: Mapped[int] = mapped_column(default=0)
    project: Mapped[Project] = relationship(back_populates="tasks")

    @hybrid_property
    def remaining(self) -> int:
        return self.estimate - self.spent


def make_engine() -> AsyncEngine:
    """Share one memory database through separate pooled connections."""
    name = f"async_lab_{uuid4().hex}"
    return create_async_engine(
        f"sqlite+aiosqlite:///file:{name}?mode=memory&cache=shared&uri=true",
        poolclass=AsyncAdaptedQueuePool,
        pool_size=2,
        max_overflow=0,
    )


async def setup(engine: AsyncEngine) -> None:
    # SQLite requires this setting on each connection, not just at table creation.
    @event.listens_for(engine.sync_engine, "connect")
    def enable_foreign_keys(connection: Any, record: Any) -> None:
        cursor = connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)


async def create_project(
    factory: async_sessionmaker[AsyncSession], name: str, titles: Sequence[str]
) -> int:
    """Commit the whole project or roll back the whole operation."""
    async with factory.begin() as session:
        project = Project(name=name, tasks=[Task(title=title) for title in titles])
        session.add(project)
        await session.flush()
        project_id = project.id
    return project_id


async def project_summary(
    factory: async_sessionmaker[AsyncSession], project_id: int
) -> tuple[str, list[str]]:
    async with factory() as session:
        statement = (
            select(Project)
            .where(Project.id == project_id)
            .options(selectinload(Project.tasks))
        )
        project = (await session.scalars(statement)).one()
        return project.name, [task.title for task in project.tasks]


async def transactions(factory: async_sessionmaker[AsyncSession]) -> None:
    async with factory() as session:
        project = Project(name="discarded")
        session.add(project)
        await session.flush()
        print("after flush:", project.id is not None, session.in_transaction())
    async with factory() as session:
        print("after close:", await session.scalar(select(func.count()).select_from(Project)))

    await create_project(factory, "kept", ["draft"])
    try:
        async with factory.begin() as session:
            session.add(Project(name="also discarded"))
            await session.flush()
            session.add(Project(name="kept"))
            await session.flush()
    except IntegrityError:
        print("duplicate: whole transaction rolled back")

    async with factory() as session:
        names = await session.scalars(select(Project.name).order_by(Project.id))
        print("stored:", list(names))


async def loading(factory: async_sessionmaker[AsyncSession]) -> None:
    project_id = await create_project(factory, "docs", ["draft", "review"])
    async with factory() as session:
        project = await session.get(Project, project_id)
        assert project is not None
        print("tasks unloaded:", "tasks" in inspect(project).unloaded)
        try:
            print(project.tasks)  # Deliberate bug: attribute access attempts hidden I/O.
        except MissingGreenlet:
            print("lazy access: MissingGreenlet")
        tasks = await project.awaitable_attrs.tasks
        print("explicit load:", [task.title for task in tasks])

    name, titles = await project_summary(factory, project_id)
    print("eager summary:", name, titles)


async def concurrent_reads(factory: async_sessionmaker[AsyncSession]) -> None:
    first = await create_project(factory, "docs", ["draft"])
    second = await create_project(factory, "release", ["test"])
    # Each call creates its session inside the task that owns it.
    # TaskGroup waits for sibling cleanup if any read fails.
    async with asyncio.TaskGroup() as group:
        reads = [
            group.create_task(project_summary(factory, key))
            for key in (first, second)
        ]
    for read in reads:
        name, titles = read.result()
        print(name, titles)


async def attribute_state(factory: async_sessionmaker[AsyncSession]) -> None:
    project_id = await create_project(factory, "docs", ["draft"])
    async with factory() as session:
        project = await session.get(Project, project_id)
        assert project is not None
        again = await session.get(Project, project_id)
        print("same identity:", project is again)
        project.name = "edited"
        # An ORM query autoflushes pending changes before executing its SELECT.
        print("query sees edit:", await session.scalar(select(Project.name)))
        await session.rollback()
        print("name expired after rollback:", "name" in inspect(project).expired_attributes)
        await session.refresh(project, ["name", "tasks"])
        print("refreshed:", project.name, [task.title for task in project.tasks])

    # Override the factory's policy to reproduce default commit expiration.
    async with factory(expire_on_commit=True) as session:
        project = await session.get(Project, project_id)
        assert project is not None
        await session.commit()
        print("name expired after commit:", "name" in inspect(project).expired_attributes)
        try:
            print(project.name)  # Deliberate bug: an expired scalar also needs I/O.
        except MissingGreenlet:
            print("expired access: MissingGreenlet")
        await session.refresh(project, ["name"])
        print("explicit scalar refresh:", project.name)


async def extensions(factory: async_sessionmaker[AsyncSession]) -> None:
    notices: list[str] = []

    def before_commit(session: Session) -> None:
        notices.append(f"before_commit: {len(session.new)} new objects")

    def after_commit(session: Session) -> None:
        notices.append("after_commit: database commit finished")

    async with factory() as session:
        event.listen(session.sync_session, "before_commit", before_commit)
        event.listen(session.sync_session, "after_commit", after_commit)
        async with session.begin():
            task = Task(title="draft", estimate=5, spent=2)
            print("Python remaining:", task.remaining)
            session.add(Project(name="docs", tasks=[task]))
        print("loaded after commit:", task.title)
    for notice in notices:
        print(notice)
    async with factory() as session:
        titles = await session.scalars(
            select(Task.title).where(Task.remaining > 0).order_by(Task.id)
        )
        print("SQL filter:", list(titles))


async def query_plan(engine: AsyncEngine, factory: async_sessionmaker[AsyncSession]) -> None:
    project_id = await create_project(factory, "docs", ["draft", "review"])
    async with engine.connect() as connection:
        result = await connection.exec_driver_sql(
            "EXPLAIN QUERY PLAN SELECT title FROM task WHERE project_id = ?",
            (project_id,),
        )
        for row in result:
            print(row[3])


async def driver_state(factory: async_sessionmaker[AsyncSession]) -> None:
    """Inspect SQLAlchemy and SQLite transaction state after a read."""
    async with factory() as session:
        await session.scalars(select(Project))
        connection = await session.connection()
        raw = await connection.get_raw_connection()
        driver = raw.driver_connection
        assert isinstance(driver, SQLiteConnection)
        print("After SELECT:")
        print("session transaction:", session.in_transaction())
        print("SQLite transaction:", driver.in_transaction)


async def main(mode: str) -> None:
    engine = make_engine()
    factory = async_sessionmaker(engine, expire_on_commit=False)
    try:
        await setup(engine)
        if mode == "transactions":
            await transactions(factory)
        elif mode == "loading":
            await loading(factory)
        elif mode == "concurrency":
            await concurrent_reads(factory)
        elif mode == "extensions":
            await extensions(factory)
        elif mode == "state":
            await attribute_state(factory)
        elif mode == "plan":
            await query_plan(engine, factory)
        elif mode == "driver":
            await driver_state(factory)
        else:
            raise ValueError(f"Unknown lab mode: {mode}")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "mode",
        choices=["transactions", "loading", "concurrency", "state", "extensions", "plan", "driver"],
    )
    asyncio.run(main(parser.parse_args().mode))
