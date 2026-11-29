"""Read public Docker Hub metadata and verify a digest without pulling layers.

Run with Python 3.13; uses the standard library and requires internet access.
No Docker daemon, account, local files, or environment credentials are used.
"""

import hashlib
import json
from urllib.request import Request, urlopen


def main() -> None:
    repository = "library/hello-world"
    token_url = (
        "https://auth.docker.io/token?service=registry.docker.io"
        "&scope=repository:library/hello-world:pull"
    )
    with urlopen(token_url, timeout=20) as response:
        token = json.load(response)["token"]

    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": ", ".join(
            [
                "application/vnd.oci.image.index.v1+json",
                "application/vnd.docker.distribution.manifest.list.v2+json",
                "application/vnd.oci.image.manifest.v1+json",
                "application/vnd.docker.distribution.manifest.v2+json",
            ]
        ),
    }
    base = f"https://registry-1.docker.io/v2/{repository}/manifests/"
    with urlopen(Request(base + "latest", headers=headers), timeout=20) as response:
        raw = response.read()
        advertised = response.headers.get("Docker-Content-Digest")

    digest = "sha256:" + hashlib.sha256(raw).hexdigest()
    if advertised is not None and advertised != digest:
        raise ValueError("Registry digest does not match the received bytes")

    with urlopen(Request(base + digest, headers=headers), timeout=20) as response:
        pinned = response.read()
    if "sha256:" + hashlib.sha256(pinned).hexdigest() != digest:
        raise ValueError("Digest request returned different content")

    print("repository: docker.io/" + repository)
    print("media type:", json.loads(raw)["mediaType"])
    print("resolved digest:", digest)
    print("digest fetch verified: True")


if __name__ == "__main__":
    main()
