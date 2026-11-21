"""Regression checks for the lesson; run python -B -m unittest -q test_lesson.py."""
import json
import unittest
from unittest.mock import patch

from graphql import GraphQLError, GraphQLResolveInfo, build_schema, graphql_sync

from trusted_operation import Principal, handle


class AdmissionTests(unittest.TestCase):
    def test_exact_budget_boundary(self) -> None:
        audit: list[str] = []
        self.assertEqual(
            handle("notes-v1", 7, Principal("mina"), audit),
            {"data": {"notes": [{"text": "Mina's note"}]}},
        )
        self.assertEqual(audit, ["notes"])
        with patch("trusted_operation.execute_sync") as execute:
            rejected_audit: list[str] = []
            body = handle("notes-v1", 8, Principal("mina"), rejected_audit)
            self.assertNotIn("data", body)
            self.assertIn("QUERY_LIMIT", json.dumps(body))
            self.assertEqual(rejected_audit, [])
            execute.assert_not_called()

    def test_invalid_inputs_never_execute(self) -> None:
        invalid: list[object] = [None, True, False, "2", 2.0, 0, -1, 11, 2**40]
        for first in invalid:
            with self.subTest(first=first), patch("trusted_operation.execute_sync") as execute:
                audit: list[str] = []
                body = handle("notes-v1", first, Principal("mina"), audit)
                self.assertNotIn("data", body)
                self.assertIn("BAD_INPUT", json.dumps(body))
                self.assertEqual(audit, [])
                execute.assert_not_called()

    def test_unknown_and_anonymous_requests_never_execute(self) -> None:
        cases = [("other", Principal("mina")), ("notes-v1", None)]
        for document_id, principal in cases:
            with (
                self.subTest(document=document_id, principal=principal),
                patch("trusted_operation.execute_sync") as execute,
            ):
                audit: list[str] = []
                body = handle(document_id, 2, principal, audit)
                self.assertNotIn("data", body)
                self.assertIn("errors", body)
                self.assertEqual(audit, [])
                execute.assert_not_called()

    def test_depth_rejection_precedes_execution(self) -> None:
        with patch("trusted_operation.DEPTH", 4), patch("trusted_operation.execute_sync") as execute:
            body = handle("notes-v1", 2, Principal("mina"), [])
            self.assertNotIn("data", body)
            self.assertIn("QUERY_LIMIT", json.dumps(body))
            execute.assert_not_called()

    def test_caller_isolation(self) -> None:
        cases = [("mina", ["Mina's note"]), ("jo", ["Jo's private note"]), ("new", [])]
        for user_id, texts in cases:
            with self.subTest(user=user_id):
                body = handle("notes-v1", 2, Principal(user_id), [])
                self.assertEqual(body, {"data": {"notes": [{"text": text} for text in texts]}})

    def test_unexpected_exception_is_masked(self) -> None:
        audit: list[str] = []
        body = handle("notes-v1", 2, Principal("outage"), audit)
        self.assertEqual(body, {
            "data": None,
            "errors": [{
                "message": "Request could not be completed",
                "path": ["notes"],
                "locations": [{"line": 1, "column": 29}],
                "extensions": {"code": "INTERNAL"},
            }],
        })
        self.assertNotIn("db.internal", json.dumps(body))
        self.assertEqual(audit, ["notes", "RuntimeError"])

    def test_page_cap_is_applied_after_owner_filter(self) -> None:
        rows = [("jo", "private")] + [("mina", str(i)) for i in range(12)]
        with patch("trusted_operation.ROWS", rows):
            for first in [1, 7]:
                with self.subTest(first=first):
                    body = handle("notes-v1", first, Principal("mina"), [])
                    self.assertEqual(body, {
                        "data": {"notes": [{"text": str(i)} for i in range(first)]},
                    })


class ExecutionTests(unittest.TestCase):
    def test_request_errors_do_not_call_resolvers(self) -> None:
        calls: list[int] = []

        def size(info: GraphQLResolveInfo[None], first: int) -> int:
            calls.append(first)
            return first

        schema = build_schema("type Query { size(first: Int!): Int! }")
        cases = [
            ("{", {}),
            ("{ missing size(first: 1) }", {}),
            ("query Size($first: Int!) { size(first: $first) }", {"first": "many"}),
            ("query A { size(first: 1) } query B { size(first: 2) }", {}),
        ]
        for query, variables in cases:
            with self.subTest(query=query):
                result = graphql_sync(schema, query, {"size": size}, variable_values=variables)
                self.assertTrue(result.errors)
                self.assertIsNone(result.data)
                self.assertEqual(calls, [])

    def test_formatted_request_error_needs_adapter_phase_information(self) -> None:
        # Pin the demonstrated graphql-core 3.3.2 helper behavior, not the wire contract.
        schema = build_schema("type Query { status: String }")
        result = graphql_sync(schema, "{ missing }")
        self.assertTrue(result.errors)
        self.assertIn("data", result.formatted)
        self.assertIsNone(result.formatted["data"])

    def test_invalid_output_fails_during_completion(self) -> None:
        schema = build_schema("type Query { status: String! count: Int }")
        result = graphql_sync(schema, "{ status count }", {"status": "ready", "count": "many"})
        self.assertEqual(result.data, {"status": "ready", "count": None})
        assert result.errors is not None
        self.assertEqual(result.errors[0].path, ["count"])

    def test_aliases_fragments_and_skip_change_actual_work(self) -> None:
        calls: list[str] = []

        def name(info: GraphQLResolveInfo[None]) -> str:
            calls.append("name")
            return "Mina"

        schema = build_schema("type Query { name: String! }")
        cases = [
            ("{ name name }", {"name": "Mina"}, 1),
            ("{ first: name second: name }", {"first": "Mina", "second": "Mina"}, 2),
            ("{ name ...Names } fragment Names on Query { name }", {"name": "Mina"}, 1),
            ("query($hide: Boolean!) { name @skip(if: $hide) }", {}, 0),
        ]
        for query, expected, count in cases:
            with self.subTest(query=query):
                calls.clear()
                result = graphql_sync(schema, query, {"name": name}, variable_values={"hide": True})
                self.assertIsNone(result.errors)
                self.assertEqual(result.data, expected)
                self.assertEqual(len(calls), count)

    def test_null_propagation_does_not_undo_a_mutation(self) -> None:
        writes: list[str] = []

        def save(info: GraphQLResolveInfo[None]) -> str:
            writes.append("saved")
            return "done"

        def fail(info: GraphQLResolveInfo[None]) -> str:
            raise GraphQLError("Unavailable")

        schema = build_schema(
            "type Query { status: String } type Mutation { save: String! fail: String! }"
        )
        result = graphql_sync(schema, "mutation { save fail }", {"save": save, "fail": fail})
        self.assertIsNone(result.data)
        self.assertTrue(result.errors)
        self.assertEqual(writes, ["saved"])

    def test_all_list_nullability_combinations(self) -> None:
        def unavailable(info: GraphQLResolveInfo[None]) -> str:
            raise GraphQLError("Email unavailable")

        root = {
            "status": "ready",
            "users": [{"email": "m@example.test"}, {"email": unavailable}],
        }
        partial = {"status": "ready", "users": [{"contact": "m@example.test"}, None]}
        cases = [
            ("[User]", partial),
            ("[User]!", partial),
            ("[User!]", {"status": "ready", "users": None}),
            ("[User!]!", None),
        ]
        for wrapper, expected in cases:
            with self.subTest(wrapper=wrapper):
                schema = build_schema(
                    f"type Query {{ status: String! users: {wrapper} }} "
                    "type User { email: String! }"
                )
                result = graphql_sync(schema, "{ status users { contact: email } }", root)
                self.assertEqual(result.data, expected)
                assert result.errors is not None
                self.assertEqual(len(result.errors), 1)
                self.assertEqual(result.errors[0].path, ["users", 1, "contact"])

    def test_returning_none_depends_on_nullability(self) -> None:
        nullable = build_schema("type Query { email: String }")
        required = build_schema("type Query { email: String! }")
        result = graphql_sync(nullable, "{ email }", {"email": None})
        self.assertEqual(result.data, {"email": None})
        self.assertIsNone(result.errors)
        result = graphql_sync(required, "{ email }", {"email": None})
        self.assertIsNone(result.data)
        self.assertTrue(result.errors)


if __name__ == "__main__":
    unittest.main()
