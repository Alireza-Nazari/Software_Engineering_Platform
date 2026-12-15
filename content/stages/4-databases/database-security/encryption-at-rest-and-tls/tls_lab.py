"""Run real TLS handshakes in memory; write disposable certificates only to workdir."""

import argparse
from pathlib import Path
import ssl
import subprocess


def openssl(workdir: Path, *args: str) -> None:
    subprocess.run(
        ["openssl", *args], cwd=workdir, check=True,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
    )


def certificates(workdir: Path) -> None:
    # These keys are disposable teaching fixtures, never deployment credentials.
    root_config = """[req]
distinguished_name=dn
x509_extensions=ca
prompt=no
[dn]
CN=Lesson Root
[ca]
basicConstraints=critical,CA:TRUE
keyUsage=critical,keyCertSign,cRLSign
subjectKeyIdentifier=hash
"""
    (workdir / "root.cnf").write_text(root_config)
    leaf_extensions = """basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:db.example.test
subjectKeyIdentifier=hash
authorityKeyIdentifier=keyid,issuer
"""
    (workdir / "leaf.ext").write_text(leaf_extensions)
    for name in ("root", "other"):
        openssl(workdir, "req", "-x509", "-newkey", "rsa:2048", "-noenc",
                "-days", "1", "-config", "root.cnf",
                "-subj", f"/CN=Lesson {name.title()} CA", "-keyout", f"{name}.key",
                "-out", f"{name}.crt")
        (workdir / f"{name}.key").chmod(0o600)
    openssl(workdir, "req", "-new", "-newkey", "rsa:2048", "-noenc",
            "-subj", "/CN=db.example.test", "-keyout", "server.key",
            "-out", "server.csr")
    (workdir / "server.key").chmod(0o600)
    openssl(workdir, "x509", "-req", "-in", "server.csr", "-CA", "root.crt",
            "-CAkey", "root.key", "-set_serial", "2", "-days", "1",
            "-extfile", "leaf.ext", "-out", "server.crt")


def exchange(workdir: Path, hostname: str, ca: str) -> tuple[str | None, bytes]:
    server_context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    server_context.load_cert_chain(workdir / "server.crt", workdir / "server.key")
    client_context = ssl.create_default_context(cafile=str(workdir / ca))
    for context in (client_context, server_context):
        # Pin the demonstration, not a general production policy.
        context.minimum_version = ssl.TLSVersion.TLSv1_3
        context.maximum_version = ssl.TLSVersion.TLSv1_3
    client_in, client_out = ssl.MemoryBIO(), ssl.MemoryBIO()
    server_in, server_out = ssl.MemoryBIO(), ssl.MemoryBIO()
    client = client_context.wrap_bio(client_in, client_out, server_hostname=hostname)
    server = server_context.wrap_bio(server_in, server_out, server_side=True)
    client_done = server_done = False
    for _ in range(20):
        if not client_done:
            try:
                client.do_handshake()
                client_done = True
            except ssl.SSLWantReadError:
                pass
        server_in.write(client_out.read())
        if not server_done:
            try:
                server.do_handshake()
                server_done = True
            except ssl.SSLWantReadError:
                pass
        client_in.write(server_out.read())
        if client_done and server_done:
            break
    else:
        raise RuntimeError("Handshake did not finish")
    client.write(b"SELECT 1;")
    server_in.write(client_out.read())
    return client.version(), server.read(1024)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workdir", type=Path, help="Existing scratch directory")
    args = parser.parse_args()
    workdir = args.workdir.resolve() / "tls-fixtures"
    workdir.mkdir(mode=0o700)  # Refuse to overwrite an earlier run's fixtures.
    certificates(workdir)
    version, plaintext = exchange(workdir, "db.example.test", "root.crt")
    print("verified connection:", version)
    print("server plaintext:", plaintext.decode())
    for label, hostname, ca in (
        ("wrong hostname", "wrong.example.test", "root.crt"),
        ("untrusted issuer", "db.example.test", "other.crt"),
    ):
        try:
            exchange(workdir, hostname, ca)
        except ssl.SSLCertVerificationError:
            print(f"{label}: rejected")
        else:
            raise AssertionError(f"{label} unexpectedly accepted")


if __name__ == "__main__":
    main()
