import grpc

import catalog_pb2 as messages
import catalog_pb2_grpc as rpc


class CatalogService(rpc.CatalogServicer):
    def GetBook(
        self, request: messages.GetBookRequest, context: grpc.ServicerContext
    ) -> messages.GetBookResponse:
        if request.book_id != "bk-7":
            context.abort(grpc.StatusCode.NOT_FOUND, "book not found")
        return messages.GetBookResponse(title="Reliable Systems")
