from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory


def main() -> None:
    root = Path(__file__).resolve().parent
    # Keep temporary outputs beside the example, never over the checked files.
    with TemporaryDirectory(dir=root) as temporary:
        subprocess.run(
            [
                sys.executable, "-m", "grpc_tools.protoc", "-I.",
                f"--python_out={temporary}",
                f"--pyi_out={temporary}",
                f"--grpc_python_out={temporary}", "catalog.proto",
            ],
            cwd=root,
            check=True,
        )
        for name in ("catalog_pb2.py", "catalog_pb2.pyi", "catalog_pb2_grpc.py"):
            if (root / name).read_bytes() != (Path(temporary) / name).read_bytes():
                raise SystemExit(f"stale generated file: {name}")
    print("generated files match")


if __name__ == "__main__":
    main()
