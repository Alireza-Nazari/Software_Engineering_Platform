import logging
import unittest

import httpx

from catalog import add_operation, new_context, schema
from lookup import operation as lookup_operation
from lookup import schema as lookup_schema
from server import app


class SchemaTests(unittest.TestCase):
    def test_lookup_preserves_both_kinds_of_absence(self) -> None:
        found = lookup_schema.execute_sync(lookup_operation, variable_values={"id": "1"})
        missing = lookup_schema.execute_sync(lookup_operation, variable_values={"id": "404"})
        self.assertIsNone(found.errors)
        self.assertIsNone(missing.errors)
        self.assertEqual(found.data, {"book": {"title": "Small Systems", "subtitle": None}})
        self.assertEqual(missing.data, {"book": None})

    def test_unselected_fields_are_not_returned(self) -> None:
        result = lookup_schema.execute_sync('{ book(bookId: "1") { title } }')
        self.assertIsNone(result.errors)
        self.assertEqual(result.data, {"book": {"title": "Small Systems"}})

    def test_successful_write_is_visible_to_a_later_query(self) -> None:
        context = new_context(can_edit=True)
        added = schema.execute_sync(
            add_operation,
            variable_values={"data": {"title": "  Reliable Jobs  "}},
            context_value=context,
        )
        self.assertIsNone(added.errors)
        self.assertEqual(
            added.data,
            {"addBook": {"book": {"id": "2", "title": "Reliable Jobs"}, "error": None}},
        )
        result = schema.execute_sync("{ books { title } }", context_value=context)
        self.assertIsNone(result.errors)
        self.assertEqual(
            result.data,
            {"books": [{"title": "Small Systems"}, {"title": "Reliable Jobs"}]},
        )

    def test_blank_title_does_not_write(self) -> None:
        context = new_context(can_edit=True)
        result = schema.execute_sync(
            add_operation,
            variable_values={"data": {"title": " \t\n"}},
            context_value=context,
        )
        self.assertIsNone(result.errors)
        self.assertEqual(
            result.data, {"addBook": {"book": None, "error": "Title must not be blank"}}
        )
        self.assertEqual(len(context.books), 1)

    def test_caller_without_permission_cannot_write(self) -> None:
        context = new_context()
        result = schema.execute_sync(
            add_operation,
            variable_values={"data": {"title": "Reliable Jobs"}},
            context_value=context,
        )
        self.assertIsNone(result.errors)
        self.assertEqual(
            result.data, {"addBook": {"book": None, "error": "Editing is not allowed"}}
        )
        self.assertEqual(len(context.books), 1)

    def test_null_and_missing_title_fail_before_a_write(self) -> None:
        for data in [{"title": None}, {}]:
            with self.subTest(data=data):
                context = new_context(can_edit=True)
                result = schema.execute_sync(
                    add_operation, variable_values={"data": data}, context_value=context
                )
                self.assertIsNotNone(result.errors)
                self.assertIsNone(result.data)
                self.assertEqual(len(context.books), 1)

    def test_fresh_context_does_not_inherit_a_previous_write(self) -> None:
        first = new_context(can_edit=True)
        result = schema.execute_sync(
            add_operation,
            variable_values={"data": {"title": "Reliable Jobs"}},
            context_value=first,
        )
        self.assertIsNone(result.errors)
        second = new_context()
        self.assertEqual(len(first.books), 2)
        self.assertEqual(len(second.books), 1)
        self.assertIsNot(first.books, second.books)


class AdapterTests(unittest.IsolatedAsyncioTestCase):
    async def test_http_query_gets_server_context(self) -> None:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.post("/", json={"query": "{ books { title } }"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"data": {"books": [{"title": "Small Systems"}]}})

    async def test_public_http_demo_rejects_writes(self) -> None:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.post(
                "/",
                json={
                    "query": add_operation,
                    "variables": {"data": {"title": "Reliable Jobs"}},
                },
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {"data": {"addBook": {"book": None, "error": "Editing is not allowed"}}},
        )


if __name__ == "__main__":
    # Expected negative tests inspect errors directly rather than duplicating them on stderr.
    logging.getLogger("strawberry.execution").disabled = True
    unittest.main()
