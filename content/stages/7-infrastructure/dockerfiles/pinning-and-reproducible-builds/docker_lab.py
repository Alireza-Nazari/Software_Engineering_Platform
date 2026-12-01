"""Resolve one base, build twice, and compare the exported image digests.

Run from any directory with Python 3.13, Docker, and Docker Buildx installed.
Select a builder that supports OCI export (for example, docker-container),
with BuildKit 0.13 or newer. Network access is needed to resolve/pull the base.
All local artifacts go into a new system temp directory (or --workdir PATH),
whose path is printed. Delete it when done. Use --platform to pick a target;
linux/amd64 on an arm64 host runs under emulation.
"""

import argparse

import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile


def capture(args: list[str]) -> str:
    return subprocess.run(args, check=True, capture_output=True, text=True).stdout.strip()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--platform", default="linux/amd64")
    parser.add_argument("--workdir", default=None, help="existing empty directory for artifacts")
    args = parser.parse_args()
    if shutil.which("docker") is None:
        raise SystemExit("Docker is required; run this lab on a Docker-enabled host.")

    # Resolve the moving tag once. Both builds use the recorded digest.
    tag = "docker.io/library/python:3.13-slim-bookworm"
    descriptor = json.loads(capture([
        "docker", "buildx", "imagetools", "inspect", tag,
        "--format", "{{json .Manifest}}",
    ]))
    digest = descriptor["digest"]
    if not isinstance(digest, str) or re.fullmatch(r"sha256:[0-9a-f]{64}", digest) is None:
        raise ValueError("The registry did not return a full SHA-256 digest")
    base = f"{tag}@{digest}"
    platform = args.platform
    epoch = 1735689600

    root = Path(args.workdir) if args.workdir else Path(tempfile.mkdtemp(prefix="docker-lab-"))
    root.mkdir(parents=True, exist_ok=True)
    context = root / "context"
    context.mkdir()
    app = b'print("release input fixed")\n'
    dockerfile = (
        "ARG BASE\n"
        "FROM ${BASE}\n"
        "WORKDIR /app\n"
        "COPY app.py .\n"
        "RUN python app.py\n"
        'CMD ["python", "app.py"]\n'
    )
    (context / "app.py").write_bytes(app)
    (context / "Dockerfile").write_text(dockerfile, encoding="utf-8")
    for path in context.iterdir():
        path.chmod(0o644)
        os.utime(path, (epoch, epoch))

    record = {
        "base": base,
        "platform": platform,
        "source_date_epoch": epoch,
        "app_sha256": hashlib.sha256(app).hexdigest(),
        "dockerfile_sha256": hashlib.sha256(dockerfile.encode()).hexdigest(),
        "docker": capture(["docker", "version", "--format", "{{json .}}"]),
        "buildx": capture(["docker", "buildx", "version"]),
        "builder": capture(["docker", "buildx", "inspect", "--bootstrap"]),
    }
    (root / "inputs.json").write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")
    print(f"Recorded inputs: {root / 'inputs.json'}", flush=True)

    digests: list[str] = []
    for name in ("first", "second"):
        metadata = root / f"{name}.json"
        subprocess.run([
            "docker", "buildx", "build",
            "--platform", platform,
            "--build-arg", f"BASE={base}",
            "--build-arg", f"SOURCE_DATE_EPOCH={epoch}",
            "--no-cache", "--network=none",
            "--provenance=false", "--sbom=false",
            "--output", f"type=oci,dest={root / (name + '.tar')},rewrite-timestamp=true",
            "--metadata-file", str(metadata),
            str(context),
        ], check=True)
        result = json.loads(metadata.read_text(encoding="utf-8"))
        digests.append(result["containerimage.digest"])

    print(f"first:  {digests[0]}")
    print(f"second: {digests[1]}")
    print(f"same exported image digest: {digests[0] == digests[1]}")
    if digests[0] != digests[1]:
        raise SystemExit("Mismatch: keep both archives and investigate before claiming reproducibility.")


if __name__ == "__main__":
    main()
