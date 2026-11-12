from concurrent.futures import ThreadPoolExecutor

import grpc

import catalog_pb2 as messages
import catalog_pb2_grpc as rpc
from service import CatalogService


def probe(register: bool) -> str:
    with ThreadPoolExecutor(max_workers=1) as workers:
        server = grpc.server(workers)
        if register:
            rpc.add_CatalogServicer_to_server(CatalogService(), server)
        port = server.add_insecure_port("127.0.0.1:0")
        if port == 0:
            raise RuntimeError("could not bind the local server")
        server.start()
        try:
            with grpc.insecure_channel(f"127.0.0.1:{port}") as channel:
                grpc.channel_ready_future(channel).result(timeout=5)
                stub = rpc.CatalogStub(channel)
                try:
                    return stub.GetBook(
                        messages.GetBookRequest(book_id="bk-7"), timeout=2
                    ).title
                except grpc.RpcError as error:
                    return error.code().name
        finally:
            server.stop(grace=0).wait()


if __name__ == "__main__":
    print("unregistered:", probe(False))
    print("registered:", probe(True))
