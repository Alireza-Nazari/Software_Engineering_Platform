"""Generate message classes with grpcio-tools; no server is involved."""

from pathlib import Path

import grpc_tools
from grpc_tools import protoc


def main() -> None:
    folder = Path(__file__).resolve().parent
    include = Path(grpc_tools.__file__).resolve().parent / "_proto"
    result = protoc.main([
        "protoc",
        f"-I{folder}",
        f"-I{include}",
        f"--python_out={folder}",
        f"--pyi_out={folder}",
        str(folder / "delivery.proto"),
    ])
    if result != 0:
        raise SystemExit(result)
    print("Generated delivery_pb2.py and delivery_pb2.pyi")


if __name__ == "__main__":
    main()
