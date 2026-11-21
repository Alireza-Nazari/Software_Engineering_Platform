"""Small proto3 schemas for the compatibility lesson; requires protobuf==5.29.5."""

from typing import Any

from google.protobuf import descriptor_pb2, descriptor_pool, message_factory


def message_type(
    fields: list[tuple[str, int, str]], *, optional: tuple[str, ...] = ()
) -> Any:
    """Build an independent lesson.Parcel class; its attributes are dynamic."""
    file = descriptor_pb2.FileDescriptorProto(
        name="parcel.proto", package="lesson", syntax="proto3"
    )
    message = file.message_type.add(name="Parcel")
    for name, number, kind in fields:
        field = message.field.add(
            name=name,
            number=number,
            type=descriptor_pb2.FieldDescriptorProto.Type.Value("TYPE_" + kind.upper()),
            label=descriptor_pb2.FieldDescriptorProto.LABEL_OPTIONAL,
        )
        if name in optional:
            field.proto3_optional = True
            field.oneof_index = len(message.oneof_decl)
            message.oneof_decl.add(name="_" + name)
    pool = descriptor_pool.DescriptorPool()
    # The third-party DescriptorPool stubs leave these methods untyped.
    pool.Add(file)  # type: ignore[no-untyped-call]
    descriptor = pool.FindMessageTypeByName("lesson.Parcel")  # type: ignore[no-untyped-call]
    return message_factory.GetMessageClass(descriptor)
