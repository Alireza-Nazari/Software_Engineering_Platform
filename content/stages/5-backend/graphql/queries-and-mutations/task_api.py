"""An in-process GraphQL task API for the lesson; requires graphql-core 3.2.6."""

import json
from dataclasses import dataclass

from graphql import ExecutionResult, GraphQLResolveInfo, build_schema, graphql_sync

SCHEMA = build_schema("""
    type Task { id: ID!, title: String!, done: Boolean! }
    type Query {
        task(id: ID!): Task
        tasks(done: Boolean = false, limit: Int! = 2): [Task!]!
    }
    type Mutation {
        setDone(id: ID!, done: Boolean!): Task
        renameTask(id: ID!, title: String!): Task
    }
""")


@dataclass
class Task:
    id: str
    title: str
    done: bool = False


class Store:
    def __init__(self) -> None:
        self.tasks = {
            "1": Task("1", "Write tests"),
            "2": Task("2", "Ship release", True),
            "3": Task("3", "Review patch"),
        }

    def task(self, info: GraphQLResolveInfo, id: str) -> Task | None:
        return self.tasks.get(id)

    def listing(
        self, info: GraphQLResolveInfo, done: bool | None = False, limit: int = 2
    ) -> list[Task]:
        if not 1 <= limit <= 10:
            raise ValueError("limit must be between 1 and 10")
        return [t for t in self.tasks.values() if done is None or t.done == done][:limit]

    def set_done(self, info: GraphQLResolveInfo, id: str, done: bool) -> Task | None:
        task = self.tasks.get(id)
        if task is not None:
            task.done = done
        return task

    def rename(self, info: GraphQLResolveInfo, id: str, title: str) -> Task | None:
        if not title.strip():
            raise ValueError("title must not be blank")
        task = self.tasks.get(id)
        if task is not None:
            task.title = title
        return task


def execute(
    source: str,
    variables: dict[str, object] | None = None,
    *,
    operation_name: str | None = None,
    store: Store | None = None,
) -> ExecutionResult:
    store = Store() if store is None else store
    root = {
        "task": store.task,
        "tasks": store.listing,
        "setDone": store.set_done,
        "renameTask": store.rename,
    }
    return graphql_sync(
        SCHEMA, source, root_value=root,
        variable_values=variables, operation_name=operation_name,
    )


def show(result: ExecutionResult) -> None:
    print(json.dumps(result.formatted, sort_keys=True))
