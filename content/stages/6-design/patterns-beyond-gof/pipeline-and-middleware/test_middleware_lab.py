"""Run with python3 -B -m unittest -v test_middleware_lab.py."""

import unittest

from middleware_lab import (
    Request,
    Response,
    audit,
    compose,
    endpoint,
    input_errors,
    require_user,
)


class MiddlewareTests(unittest.TestCase):
    def test_allowed_request_returns_through_outer_layer(self) -> None:
        app = compose(endpoint, (audit, input_errors, require_user))
        request = Request("Ada")
        self.assertEqual(app(request), Response(200, "hello Ada"))
        self.assertEqual(request.events, [
            "audit:enter", "gate:pass", "endpoint",
            "audit:status=200", "audit:exit",
        ])

    def test_rejection_never_calls_endpoint(self) -> None:
        def forbidden(request: Request) -> Response:
            self.fail("The endpoint must not see an anonymous request")

        app = compose(forbidden, (audit, input_errors, require_user))
        request = Request(None)
        self.assertEqual(app(request), Response(401, "sign in"))
        self.assertEqual(request.events, [
            "audit:enter", "gate:stop", "audit:status=401", "audit:exit",
        ])

    def test_known_error_is_translated_before_audit_sees_response(self) -> None:
        app = compose(endpoint, (audit, input_errors, require_user))
        request = Request("Ada", "/bad")
        self.assertEqual(app(request), Response(400, "invalid input"))
        self.assertEqual(request.events, [
            "audit:enter", "gate:pass", "endpoint", "input:rejected",
            "audit:status=400", "audit:exit",
        ])

    def test_unexpected_error_propagates_after_cleanup(self) -> None:
        error = RuntimeError("broken dependency")

        def broken(request: Request) -> Response:
            raise error

        app = compose(broken, (audit, input_errors, require_user))
        request = Request("Ada")
        with self.assertRaises(RuntimeError) as caught:
            app(request)
        self.assertIs(caught.exception, error)
        self.assertEqual(request.events, [
            "audit:enter", "gate:pass", "audit:exit",
        ])

    def test_unrelated_value_error_is_not_an_input_error(self) -> None:
        error = ValueError("internal conversion failed")

        def broken(request: Request) -> Response:
            raise error

        app = compose(broken, (audit, input_errors, require_user))
        request = Request("Ada")
        with self.assertRaises(ValueError) as caught:
            app(request)
        self.assertIs(caught.exception, error)
        self.assertEqual(request.events, [
            "audit:enter", "gate:pass", "audit:exit",
        ])

    def test_delegation_preserves_request_and_response(self) -> None:
        request = Request("Ada")
        response = Response(202, "queued")
        received: list[Request] = []

        def queued(incoming: Request) -> Response:
            received.append(incoming)
            return response

        app = compose(queued, (audit, input_errors, require_user))
        self.assertIs(app(request), response)
        self.assertEqual(len(received), 1)
        self.assertIs(received[0], request)
        self.assertEqual(request.events, [
            "audit:enter", "gate:pass", "audit:status=202", "audit:exit",
        ])

    def test_chain_can_be_reused_after_failure(self) -> None:
        def sometimes_broken(request: Request) -> Response:
            if request.path == "/broken":
                raise RuntimeError("temporary failure")
            return endpoint(request)

        app = compose(sometimes_broken, (audit, input_errors, require_user))
        failed = Request("Ada", "/broken")
        with self.assertRaises(RuntimeError):
            app(failed)
        failed_events = list(failed.events)
        recovered = Request("Grace")
        self.assertEqual(app(recovered), Response(200, "hello Grace"))
        self.assertEqual(recovered.events, [
            "audit:enter", "gate:pass", "endpoint",
            "audit:status=200", "audit:exit",
        ])
        self.assertEqual(failed.events, failed_events)

    def test_empty_chain_preserves_endpoint(self) -> None:
        self.assertIs(compose(endpoint, ()), endpoint)

    def test_compose_does_not_execute_requests(self) -> None:
        calls: list[str] = []

        def counted(request: Request) -> Response:
            calls.append("called")
            return Response(200, "ok")

        app = compose(counted, (audit, input_errors, require_user))
        self.assertEqual(calls, [])
        app(Request("Ada"))
        self.assertEqual(calls, ["called"])

    def test_requests_keep_independent_event_lists(self) -> None:
        app = compose(endpoint, (audit, input_errors, require_user))
        first, second = Request("Ada"), Request(None)
        app(first)
        before = list(first.events)
        app(second)
        self.assertEqual(first.events, before)
        self.assertIsNot(first.events, second.events)


if __name__ == "__main__":
    unittest.main()
