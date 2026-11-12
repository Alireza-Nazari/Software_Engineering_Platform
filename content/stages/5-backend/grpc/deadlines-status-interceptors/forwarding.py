"""An incoming deadline bounds a real downstream RPC."""

from __future__ import annotations

import grpc

from rpc_lab import serve


def child_timeout(remaining: float | None, cap: float = 0.2, reserve: float = 0.02) -> float:
    if remaining is None:
        return cap
    budget = min(cap, remaining - reserve)
    if budget <= 0:
        raise TimeoutError("No time remains for another RPC")
    return budget


def catalog(request: bytes, context: grpc.ServicerContext) -> bytes:
    return b"tea"


def main() -> None:
    with serve(catalog) as child_target:
        with grpc.insecure_channel(child_target) as child_channel:
            grpc.channel_ready_future(child_channel).result(timeout=5.0)
            get = child_channel.unary_unary(
                "/lesson.Catalog/Get", request_serializer=None, response_deserializer=None
            )

            def checkout(request: bytes, context: grpc.ServicerContext) -> bytes:
                if not context.is_active():
                    context.abort(grpc.StatusCode.CANCELLED, "request ended")
                try:
                    budget = child_timeout(context.time_remaining())
                except TimeoutError:
                    context.abort(grpc.StatusCode.DEADLINE_EXCEEDED, "budget spent")
                child = get.future(request, timeout=budget)

                def cancel_child() -> None:
                    child.cancel()  # type: ignore[no-untyped-call]

                if not context.add_callback(cancel_child):
                    cancel_child()
                try:
                    reply: bytes = child.result()
                    return b"checkout: " + reply
                except grpc.FutureCancelledError:
                    context.abort(grpc.StatusCode.CANCELLED, "request ended")
                except grpc.RpcError as error:
                    # This read-only teaching proxy preserves the child's code.
                    context.abort(error.code(), "catalog request failed")

            with serve(checkout, service="lesson.Checkout", name="Place") as parent_target:
                with grpc.insecure_channel(parent_target) as parent_channel:
                    grpc.channel_ready_future(parent_channel).result(timeout=5.0)
                    checkout_call = parent_channel.unary_unary(
                        "/lesson.Checkout/Place",
                        request_serializer=None,
                        response_deserializer=None,
                    )
                    print(checkout_call(b"tea", timeout=2.0).decode())


if __name__ == "__main__":
    main()
