import catalog_pb2 as messages

request = messages.GetBookRequest(book_id="bk-7")
payload = request.SerializeToString()
restored = messages.GetBookRequest.FromString(payload)
service = messages.DESCRIPTOR.services_by_name["Catalog"]
method = service.methods_by_name["GetBook"]

print(restored.book_id)
print(service.full_name)
print(method.input_type.full_name)
print(method.output_type.full_name)
print(method.client_streaming, method.server_streaming)
