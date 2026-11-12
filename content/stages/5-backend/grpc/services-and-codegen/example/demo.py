from concurrent.futures import ThreadPoolExecutor

import grpc

import catalog_pb2 as messages
import catalog_pb2_grpc as rpc
from service import CatalogService


def main() -> None:
    with ThreadPoolExecutor(max_workers=2) as workers:
        server = grpc.server(workers)
        rpc.add_CatalogServicer_to_server(CatalogService(), server)
        # Port zero asks the OS for an available local port.
        port = server.add_insecure_port("127.0.0.1:0")
        if port == 0:
            raise RuntimeError("could not bind the local server")
        server.start()
        try:
            with grpc.insecure_channel(f"127.0.0.1:{port}") as channel:
                grpc.channel_ready_future(channel).result(timeout=5)
                stub = rpc.CatalogStub(channel)
                reply = stub.GetBook(
                    messages.GetBookRequest(book_id="bk-7"), timeout=2
                )
                print(reply.title)
                try:
                    stub.GetBook(
                        messages.GetBookRequest(book_id="missing"), timeout=2
                    )
                except grpc.RpcError as error:
                    print(error.code().name)
        finally:
            server.stop(grace=0).wait()


if __name__ == "__main__":
    main()
