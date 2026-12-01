"""Run real TLS 1.3 handshakes in memory; keep disposable files in --work-dir.

Requires Python 3.13 and the OpenSSL 3.x/4.x command-line tool. No sockets,
system trust changes, third-party Python packages, or network access are used.
"""

import argparse
import hashlib
import os
from pathlib import Path
import ssl
import subprocess
from typing import cast


def openssl(work: Path, *args: str) -> None:
    result = subprocess.run(
        ["openssl", *args], cwd=work, capture_output=True, text=True, check=False
    )
    if result.returncode:
        raise RuntimeError(result.stderr)


def make_ca(work: Path, name: str) -> None:
    openssl(
        work, "req", "-config", "openssl.cnf", "-x509", "-newkey", "ec",
        "-pkeyopt", "ec_paramgen_curve:P-256", "-noenc", "-sha256",
        "-keyout", f"{name}.key", "-out", f"{name}.crt", "-days", "2",
        "-subj", f"/CN={name}",
        "-addext", "basicConstraints=critical,CA:TRUE,pathlen:0",
        "-addext", "keyUsage=critical,keyCertSign,cRLSign",
        "-addext", "subjectKeyIdentifier=hash",
    )


def make_leaf(
    work: Path, name: str, ca: str, serial: int, san: str, purpose: str
) -> None:
    openssl(
        work, "req", "-config", "openssl.cnf", "-new", "-newkey", "ec",
        "-pkeyopt", "ec_paramgen_curve:P-256", "-noenc", "-sha256",
        "-keyout", f"{name}.key", "-out", f"{name}.csr",
        "-subj", f"/CN={name}",
    )
    (work / f"{name}.ext").write_text(
        "basicConstraints=critical,CA:FALSE\n"
        "keyUsage=critical,digitalSignature\n"
        f"extendedKeyUsage={purpose}\n"
        f"subjectAltName={san}\n"
        "subjectKeyIdentifier=hash\n"
        "authorityKeyIdentifier=keyid,issuer\n"
    )
    openssl(
        work, "x509", "-req", "-in", f"{name}.csr", "-CA", f"{ca}.crt",
        "-CAkey", f"{ca}.key", "-set_serial", str(serial), "-days", "2",
        "-sha256", "-extfile", f"{name}.ext", "-out", f"{name}.crt",
    )


def contexts(
    work: Path, identity: str | None, *, require_client: bool = True
) -> tuple[ssl.SSLContext, ssl.SSLContext]:
    client = ssl.create_default_context(cafile=str(work / "root.crt"))
    client.hostname_checks_common_name = False
    if identity is not None:
        client.load_cert_chain(work / f"{identity}.crt", work / f"{identity}.key")

    server = ssl.create_default_context(
        ssl.Purpose.CLIENT_AUTH, cafile=str(work / "root.crt")
    )
    server.load_cert_chain(work / "server.crt", work / "server.key")
    server.verify_mode = ssl.CERT_REQUIRED if require_client else ssl.CERT_OPTIONAL
    for context in (client, server):
        # Fix the protocol version to make the experiment reproducible.
        context.minimum_version = ssl.TLSVersion.TLSv1_3
        context.maximum_version = ssl.TLSVersion.TLSv1_3
    return client, server


def transfer(source: ssl.MemoryBIO, destination: ssl.MemoryBIO) -> None:
    data = source.read()
    if data:
        destination.write(data)


def exchange(
    work: Path, identity: str | None, hostname: str = "payments.test",
    *, require_client: bool = True,
) -> str:
    client_context, server_context = contexts(work, identity, require_client=require_client)
    client_in, client_out = ssl.MemoryBIO(), ssl.MemoryBIO()
    server_in, server_out = ssl.MemoryBIO(), ssl.MemoryBIO()
    client = client_context.wrap_bio(client_in, client_out, server_hostname=hostname)
    server = server_context.wrap_bio(server_in, server_out, server_side=True)
    finished = [False, False]

    # Each endpoint advances its real TLS state machine when new bytes arrive.
    for _ in range(20):
        for index, (side, peer) in enumerate((("client", client), ("server", server))):
            if finished[index]:
                continue
            try:
                peer.do_handshake()
                finished[index] = True
            except ssl.SSLWantReadError:
                pass
            except ssl.SSLCertVerificationError as error:
                return f"{side}: {error.reason} ({error.verify_message})"
            except ssl.SSLError as error:
                return f"{side}: {error.reason}"
        transfer(client_out, server_in)
        transfer(server_out, client_in)
        if all(finished):
            break
    else:
        raise RuntimeError("Handshake failed to make progress")

    certificate = server.getpeercert()
    if certificate is None:
        if require_client:
            raise RuntimeError("Required client certificate missing after handshake")
        return f"{server.version()}; unauthenticated; deny"
    # This application accepts exactly one URI identity in its private CA profile.
    # ssl decodes this field into (name type, name value) pairs.
    names = cast(tuple[tuple[str, str], ...], certificate.get("subjectAltName", ()))
    identities = [value for kind, value in names if kind == "URI"]
    client.write(b"charge")
    transfer(client_out, server_in)
    action = server.read(64)
    allowed = identities == ["urn:academy:billing"] and action == b"charge"
    return f"{server.version()}; {'allow' if allowed else 'deny'}"


def certificate_pins(work: Path, name: str) -> tuple[bytes, bytes]:
    certificate = subprocess.run(
        ["openssl", "x509", "-in", f"{name}.crt", "-outform", "DER"],
        cwd=work, capture_output=True, check=True,
    ).stdout
    public_key = subprocess.run(
        ["openssl", "x509", "-in", f"{name}.crt", "-pubkey", "-noout"],
        cwd=work, capture_output=True, check=True,
    ).stdout
    spki = subprocess.run(
        ["openssl", "pkey", "-pubin", "-outform", "DER"],
        input=public_key, cwd=work, capture_output=True, check=True,
    ).stdout
    return hashlib.sha256(certificate).digest(), hashlib.sha256(spki).digest()


def demonstrate_renewal(work: Path) -> None:
    # Reuse the server's signed request (and key), but issue a distinct certificate.
    openssl(
        work, "x509", "-req", "-in", "server.csr", "-CA", "root.crt",
        "-CAkey", "root.key", "-set_serial", "6", "-days", "3", "-sha256",
        "-extfile", "server.ext", "-out", "renewed.crt",
    )
    old_certificate, old_key = certificate_pins(work, "server")
    new_certificate, new_key = certificate_pins(work, "renewed")
    print("same certificate pin:", old_certificate == new_certificate)
    print("same SPKI pin:", old_key == new_key)
    assert old_certificate != new_certificate and old_key == new_key


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work-dir", required=True, type=Path)
    args = parser.parse_args()
    work = args.work_dir.resolve()
    if not work.is_dir() or any(work.iterdir()):
        parser.error("--work-dir must name an existing empty disposable directory")
    os.umask(0o077)
    (work / "openssl.cnf").write_text("[req]\ndistinguished_name=dn\n[dn]\n")
    make_ca(work, "root")
    make_ca(work, "other-root")
    make_leaf(work, "server", "root", 1, "DNS:payments.test", "serverAuth")
    make_leaf(work, "billing", "root", 2, "URI:urn:academy:billing", "clientAuth")
    make_leaf(work, "reports", "root", 3, "URI:urn:academy:reports", "clientAuth")
    make_leaf(work, "outsider", "other-root", 1, "URI:urn:academy:billing", "clientAuth")
    make_leaf(work, "wrong-purpose", "root", 4, "URI:urn:academy:billing", "serverAuth")

    cases = [
        ("trusted billing", "billing", "payments.test", "TLSv1.3; allow"),
        ("no certificate", None, "payments.test", "server: PEER_DID_NOT_RETURN_A_CERTIFICATE"),
        ("untrusted issuer", "outsider", "payments.test",
         "server: CERTIFICATE_VERIFY_FAILED (unable to get local issuer certificate)"),
        ("wrong server name", "billing", "wrong.test",
         "client: CERTIFICATE_VERIFY_FAILED (Hostname mismatch, certificate is not valid for 'wrong.test'.)"),
        ("wrong purpose", "wrong-purpose", "payments.test",
         "server: CERTIFICATE_VERIFY_FAILED (unsuitable certificate purpose)"),
        ("trusted reports", "reports", "payments.test", "TLSv1.3; deny"),
    ]
    for label, identity, hostname, expected in cases:
        actual = exchange(work, identity, hostname)
        print(f"{label}: {actual}")
        if actual != expected:
            raise AssertionError(f"Expected {expected!r}, got {actual!r}")
    optional = exchange(work, None, require_client=False)
    print(f"optional, no certificate: {optional}")
    assert optional == "TLSv1.3; unauthenticated; deny"
    demonstrate_renewal(work)


if __name__ == "__main__":
    main()
