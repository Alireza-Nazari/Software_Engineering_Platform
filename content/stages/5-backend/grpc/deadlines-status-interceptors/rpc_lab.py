"""Local synchronous gRPC lab; Python 3.13, grpcio 1.78.0."""

from __future__ import annotations

import argparse
from collections.abc import Callable, Iterator, Sequence
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from threading import Event

import grpc


class Trace(grpc.ServerInterceptor):  # type: ignore[type-arg]
    def __init__(self, label: str) -> None:
        self.label = label

    def intercept_service(
        self,
        continuation: Callable[
            [grpc.HandlerCallDetails], grpc.RpcMethodHandler[bytes, bytes] | None
        ],
        handler_call_details: grpc.HandlerCallDetails,
    ) -> grpc.RpcMethodHandler[bytes, bytes] | None:
        handler = continuation(handler_call_details)
        if handler is None or handler.unary_unary is None:
            return handler  # Preserve unknown methods and streaming handlers.
        behavior = handler.unary_unary

        def wrapped(request: bytes, context: grpc.ServicerContext) -> bytes:
            print(f"{self.label}: enter", flush=True)
            try:
                result: bytes = behavior(request, context)
                return result
            finally:
                print(f"{self.label}: leave", flush=True)

        return grpc.unary_unary_rpc_method_handler(
            wrapped,
            request_deserializer=handler.request_deserializer,
            response_serializer=handler.response_serializer,
        )


@contextmanager
def serve(
    behavior: Callable[[bytes, grpc.ServicerContext], bytes],
    interceptors: Sequence[grpc.ServerInterceptor[bytes, bytes]] = (),
    service: str = "lesson.Catalog",
    name: str = "Get",
) -> Iterator[str]:
    with ThreadPoolExecutor(max_workers=4) as pool:
        server = grpc.server(pool, interceptors=list(interceptors))
        method = grpc.unary_unary_rpc_method_handler(behavior)
        server.add_generic_rpc_handlers(
            (grpc.method_handlers_generic_handler(service, {name: method}),)
        )
        port = server.add_insecure_port("127.0.0.1:0")
        if port == 0:
            raise RuntimeError("Could not bind a loopback port")
        server.start()
        try:
            yield f"127.0.0.1:{port}"
        finally:
            server.stop(0).wait()


def run(mode: str) -> None:
    entered, stopped = Event(), Event()

    def lookup(request: bytes, context: grpc.ServicerContext) -> bytes:
        if request == b"":
            context.abort(grpc.StatusCode.INVALID_ARGUMENT, "item id is required")
        if request == b"missing":
            context.abort(grpc.StatusCode.NOT_FOUND, "item not found")
        if request == b"slow":
            entered.set()
            try:
                while context.is_active():
                    stopped.wait(0.01)  # A short unit of simulated work.
            finally:
                stopped.set()
            return b"discarded"
        return b"tea"

    interceptors = (Trace("outer"), Trace("inner")) if mode == "trace" else ()
    with serve(lookup, interceptors) as target:
        with grpc.insecure_channel(target) as channel:
            grpc.channel_ready_future(channel).result(timeout=5.0)
            get = channel.unary_unary(
                "/lesson.Catalog/Get", request_serializer=None, response_deserializer=None
            )
            if mode in {"basic", "trace"}:
                reply, call = get.with_call(b"tea", timeout=2.0)
                print(call.code().name, reply.decode())
            elif mode == "status":
                for request in (b"", b"missing"):
                    try:
                        get(request, timeout=2.0)
                    except grpc.RpcError as error:
                        print(error.code().name, error.details())
            else:
                pending = get.future(b"slow", timeout=1.0 if mode == "deadline" else 5.0)
                assert entered.wait(3.0), "Handler did not start in time"
                if mode == "cancel":
                    assert pending.cancel()  # type: ignore[no-untyped-call]
                try:
                    pending.result()
                except grpc.FutureCancelledError:
                    print("client: local future cancelled")
                except grpc.RpcError as error:
                    print("client:", error.code().name)
                assert stopped.wait(3.0), "Worker did not observe termination"
                print("worker stopped:", stopped.is_set())


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=("basic", "status", "deadline", "cancel", "trace"))
    run(parser.parse_args().mode)
