"""Real TLS 1.3 handshakes over memory buffers; no sockets or web server.

Usage: python3 tls_lab.py EXISTING_EMPTY_SCRATCH_DIRECTORY
Requires Python 3.13 with TLS 1.3 support and OpenSSL CLI 3+ (tested: 4.1.0).
Creates disposable certificates and private keys only in the supplied directory.
"""

from pathlib import Path
import ssl
import subprocess
import sys


# OpenSSL's X509_V_ERR_HOSTNAME_MISMATCH; Python exposes it as verify_code.
HOSTNAME_MISMATCH = 62
SELF_SIGNED_UNTRUSTED = 18


def create_identity(folder: Path, name: str) -> None:
    """Each self-signed certificate is an explicit, local test trust anchor."""
    subprocess.run(
        [
            "openssl", "req", "-x509", "-newkey", "rsa:2048", "-noenc",
            "-sha256", "-days", "1", "-subj", f"/CN={name}",
            "-addext", f"subjectAltName=DNS:{name}",
            "-addext", "basicConstraints=critical,CA:FALSE",
            "-addext", "keyUsage=critical,digitalSignature",
            "-addext", "extendedKeyUsage=serverAuth",
            "-keyout", str(folder / f"{name}.key"),
            "-out", str(folder / f"{name}.pem"),
        ],
        check=True, capture_output=True,
    )


def server_context(folder: Path, name: str) -> ssl.SSLContext:
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.minimum_version = ssl.TLSVersion.TLSv1_3
    context.maximum_version = ssl.TLSVersion.TLSv1_3
    context.load_cert_chain(folder / f"{name}.pem", folder / f"{name}.key")
    return context


def transfer(source: ssl.MemoryBIO, target: ssl.MemoryBIO) -> None:
    data = source.read()
    if data:
        target.write(data)


def connect(
    folder: Path,
    hostname: str,
    wrong_certificate: bool = False,
    trust_shop: bool = True,
) -> str:
    contexts = {name: server_context(folder, name) for name in ("shop.test", "blog.test")}
    initial = server_context(folder, "blog.test")
    rejected_name = False

    def select_identity(
        connection: ssl.SSLObject,
        name: str | None,
        initial_context: ssl.SSLContext,
    ) -> int | None:
        nonlocal rejected_name
        normalized = name.lower() if name is not None else None
        if normalized not in contexts:
            rejected_name = True
            print(f"SNI {name} -> reject")
            return ssl.ALERT_DESCRIPTION_UNRECOGNIZED_NAME
        selected = "blog.test" if wrong_certificate else normalized
        assert selected is not None
        connection.context = contexts[selected]
        print(f"SNI {name} -> certificate {selected}")
        return None

    initial.sni_callback = select_identity
    trust_file = "trust.pem" if trust_shop else "blog.test.pem"
    client_context = ssl.create_default_context(cafile=str(folder / trust_file))
    client_context.minimum_version = ssl.TLSVersion.TLSv1_3
    client_context.maximum_version = ssl.TLSVersion.TLSv1_3
    client_in, client_out = ssl.MemoryBIO(), ssl.MemoryBIO()
    server_in, server_out = ssl.MemoryBIO(), ssl.MemoryBIO()
    client = client_context.wrap_bio(client_in, client_out, server_hostname=hostname)
    server = initial.wrap_bio(server_in, server_out, server_side=True)
    client_done = server_done = False
    try:
        # Bound the loop so a programming error cannot hang the demonstration.
        for _ in range(20):
            if not client_done:
                try:
                    client.do_handshake()
                    client_done = True
                except ssl.SSLWantReadError:
                    pass
            transfer(client_out, server_in)
            if not server_done:
                try:
                    server.do_handshake()
                    server_done = True
                except ssl.SSLWantReadError:
                    pass
            transfer(server_out, client_in)
            if client_done and server_done:
                break
        else:
            raise RuntimeError("Handshake did not finish")
    except ssl.SSLCertVerificationError as error:
        # Classify only the two deliberately induced verification failures.
        failures = {
            HOSTNAME_MISMATCH: "hostname verification failed",
            SELF_SIGNED_UNTRUSTED: "self-signed certificate not trusted",
        }
        if error.verify_code not in failures:
            raise
        result = failures[error.verify_code]
        print(f"result: {result}; no application data")
        return result
    except ssl.SSLError as error:
        if not rejected_name or error.reason != "CALLBACK_FAILED":
            raise
        print("result: unrecognized SNI rejected; no application data")
        return "unrecognized name"

    if client.version() != "TLSv1.3" or server.version() != "TLSv1.3":
        raise RuntimeError("Both peers must negotiate TLS 1.3")
    print(f"result: {client.version()}, certificate and hostname verified")
    if client.write(b"hello") != 5:
        raise RuntimeError("Incomplete application write")
    transfer(client_out, server_in)
    received = server.read(5)
    if received != b"hello":
        raise RuntimeError("Application payload did not arrive intact")
    print("application:", received.decode("ascii"))
    return "verified"


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 tls_lab.py EXISTING_EMPTY_SCRATCH_DIRECTORY")
    folder = Path(sys.argv[1]).resolve()
    if (
        not folder.is_dir()
        or folder.is_relative_to(Path(__file__).resolve().parent)
        or any(folder.iterdir())
    ):
        raise SystemExit("Supply an existing empty scratch directory outside the lesson")
    for name in ("shop.test", "blog.test"):
        create_identity(folder, name)
    (folder / "trust.pem").write_bytes(
        (folder / "shop.test.pem").read_bytes() + (folder / "blog.test.pem").read_bytes()
    )
    cases = [
        ("GOOD SHOP ROUTE", "shop.test", False, True, "verified"),
        ("GOOD BLOG ROUTE", "blog.test", False, True, "verified"),
        ("WRONG CERTIFICATE", "shop.test", True, True, "hostname verification failed"),
        ("UNTRUSTED CERTIFICATE", "shop.test", False, False, "self-signed certificate not trusted"),
        ("UNKNOWN NAME", "unknown.test", False, True, "unrecognized name"),
        # An IP reference identity keeps verification enabled but sends no SNI.
        ("MISSING SNI", "192.0.2.20", False, True, "unrecognized name"),
    ]
    for label, hostname, wrong_certificate, trust_shop, expected in cases:
        print(label)
        result = connect(folder, hostname, wrong_certificate, trust_shop)
        if result != expected:
            raise RuntimeError(f"{label}: expected {expected}, got {result}")


if __name__ == "__main__":
    main()
