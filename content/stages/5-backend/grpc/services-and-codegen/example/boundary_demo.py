from concurrent.futures import ThreadPoolExecutor

import grpc

import catalog_pb2 as messages
import catalog_pb2_grpc as rpc

SHARED = messages.GetBookResponse(title="Reliable Systems")


class SharedObject(rpc.CatalogServicer):
    def GetBook(self, request, context):  # type: ignore[no-untyped-def]
        return SHARED


class Buggy(rpc.CatalogServicer):
    def GetBook(self, request, context):  # type: ignore[no-untyped-def]
        raise ValueError("boom")


def run(servicer: rpc.CatalogServicer) -> None:
    with ThreadPoolExecutor(max_workers=1) as workers:
        server = grpc.server(workers)
        rpc.add_CatalogServicer_to_server(servicer, server)
        port = server.add_insecure_port("127.0.0.1:0")
        server.start()
        try:
            with grpc.insecure_channel(f"127.0.0.1:{port}") as channel:
                stub = rpc.CatalogStub(channel)
                try:
                    reply = stub.GetBook(
                        messages.GetBookRequest(book_id="bk-7"), timeout=2
                    )
                    reply.title = "Changed on client"
                    print("client:", reply.title, "| server:", SHARED.title)
                except grpc.RpcError as error:
                    print(error.code().name, "|", error.details())
        finally:
            server.stop(grace=0).wait()


if __name__ == "__main__":
    run(SharedObject())
    run(Buggy())
