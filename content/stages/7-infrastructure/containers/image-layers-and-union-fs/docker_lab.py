"""Run the lesson's real Docker experiments with isolated resource names.

Requires Python 3.13+, Docker with a running Linux-container engine, and Buildx.
Builds use your active buildx builder, which must be able to use local images as
a base (the docker driver; check `docker buildx ls`).
Run from any directory: python3 /path/to/docker_lab.py lifecycle|cache
Build contexts are temporary directories beside this script. Only resources with
this run's unique names are removed. Base images and build cache are retained.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import shlex
import shutil
import subprocess
import tempfile
import uuid


def docker(*args: str) -> str:
    command = ["docker", *args]
    print("$", shlex.join(command), flush=True)
    completed = subprocess.run(
        command, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        check=False,
    )
    print(completed.stdout, end="", flush=True)
    completed.check_returncode()
    return completed.stdout.strip()


def cleanup(*args: str) -> None:
    command = ["docker", *args]
    print("$", shlex.join(command), flush=True)
    completed = subprocess.run(
        command, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        check=False,
    )
    if completed.returncode:
        print("Cleanup notice:", completed.stdout.strip(), flush=True)


def build(context: Path, image: str) -> None:
    docker(
        "buildx", "build", "--progress=plain", "--load",
        "--tag", image, str(context),
    )


def lifecycle(context: Path, base: str, image: str, names: list[str]) -> None:
    command = (
        "from pathlib import Path; "
        "p = Path('/message.txt'); "
        "print('before:', p.read_text().strip()); "
        "p.write_text('edited\\n'); "
        "print('after:', p.read_text().strip())"
    )
    (context / "message.txt").write_text("original\n")
    (context / "Dockerfile").write_text(
        f"FROM {base}\n"
        "COPY message.txt /message.txt\n"
        f"CMD {json.dumps(['python', '-c', command])}\n"
    )
    build(context, image)
    docker("image", "history", "--no-trunc", image)
    print("=== First start ===", flush=True)
    docker("run", "--name", names[0], image)
    first_changes = docker("container", "diff", names[0])
    assert "C /message.txt" in first_changes.splitlines()
    print("=== Same container, second start ===", flush=True)
    restart = docker("start", "--attach", names[0])
    assert "before: edited" in restart.splitlines()
    print("=== Fresh container from the same image ===", flush=True)
    fresh = docker("run", "--name", names[1], image)
    assert "before: original" in fresh.splitlines()
    docker("container", "diff", names[1])


def cache(context: Path, base: str, image: str) -> None:
    (context / "title.txt").write_text("release report\n")
    (context / "body.txt").write_text("Body version 1\n")
    (context / "Dockerfile").write_text(
        f"FROM {base}\n"
        "WORKDIR /report\n"
        "COPY title.txt .\n"
        'RUN python -c "from pathlib import Path; '
        "Path('heading.txt').write_text(Path('title.txt').read_text().upper())" + '"\n'
        "COPY body.txt .\n"
        'RUN python -c "from pathlib import Path; '
        "Path('report.txt').write_text(Path('heading.txt').read_text() + "
        "Path('body.txt').read_text())" + '"\n'
        + "CMD " + json.dumps([
            "python", "-c",
            "from pathlib import Path; print(Path('report.txt').read_text(), end='')",
        ]) + "\n"
    )
    print("=== Build 1: initial inputs ===", flush=True)
    build(context, image)
    print("=== Build 2: identical inputs ===", flush=True)
    build(context, image)
    (context / "body.txt").write_text("Body version 2\n")
    print("=== Build 3: only body.txt changed ===", flush=True)
    build(context, image)
    report = docker("run", "--rm", image)
    assert report == "RELEASE REPORT\nBody version 2"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("experiment", choices=["lifecycle", "cache"])
    args = parser.parse_args()
    if shutil.which("docker") is None:
        parser.exit(2, "Docker is required; run this experiment on a Docker host.\n")

    docker("version")
    docker("buildx", "version")
    docker("info", "--format", "{{json .Driver}}")
    docker("pull", "python:3.13-slim")
    # A local tag gives BuildKit a normal image reference while keeping the
    # resolved base fixed across all builds in this experiment.
    base_id = docker("image", "inspect", "--format", "{{.Id}}", "python:3.13-slim")
    suffix = uuid.uuid4().hex
    base = f"se-academy-layers-base:{suffix}"
    image = f"se-academy-layers-{args.experiment}:{suffix}"
    names = [f"se-academy-layers-{suffix}-a", f"se-academy-layers-{suffix}-b"]
    docker("image", "tag", base_id, base)
    try:
        docker("run", "--rm", base, "python", "--version")
        with tempfile.TemporaryDirectory(
            prefix=".docker-layers-", dir=Path(__file__).resolve().parent,
        ) as directory:
            context = Path(directory)
            if args.experiment == "lifecycle":
                lifecycle(context, base, image, names)
            else:
                cache(context, base, image)
    finally:
        if args.experiment == "lifecycle":
            for name in names:
                cleanup("container", "rm", "--force", name)
        cleanup("image", "rm", image)
        cleanup("image", "rm", base)


if __name__ == "__main__":
    main()
