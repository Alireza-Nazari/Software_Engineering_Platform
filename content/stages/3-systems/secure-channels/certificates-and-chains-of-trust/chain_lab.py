"""Create a disposable certificate chain and check it without opening sockets.

Usage: python3 chain_lab.py /absolute/path/to/new/lab-directory
Requires OpenSSL with the options used below; verified on OpenSSL 4.1.0.
Never install this teaching root in a system or browser trust store.
"""

from pathlib import Path
import os
import re
import subprocess
import sys
import time


CONFIG = """\
[req]
distinguished_name = dn
prompt = no
[dn]
CN = Unused default
[root]
basicConstraints = critical,CA:TRUE,pathlen:1
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid:always
[intermediate]
basicConstraints = critical,CA:TRUE,pathlen:0
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid:always
[server]
basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature
extendedKeyUsage = serverAuth
subjectAltName = DNS:shop.example.test
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid:always
"""


def openssl(folder: Path, *args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["openssl", *args], cwd=folder, text=True, capture_output=True, check=False
    )


def require_success(folder: Path, *args: str) -> None:
    result = openssl(folder, *args)
    if result.returncode != 0:
        raise RuntimeError(result.stdout + result.stderr)


def check_case(folder: Path, label: str, expected_error: int | None,
               *options: str) -> None:
    result = openssl(
        folder, "verify", "-no-CAfile", "-no-CApath", "-no-CAstore",
        "-x509_strict", *options, "server.pem"
    )
    details = result.stdout + result.stderr
    if expected_error is None:
        if result.returncode != 0:
            raise RuntimeError(details)
        print(f"{label}: ACCEPT")
    else:
        errors = {int(n) for n in re.findall(r"error (\d+) at", details)}
        if result.returncode == 0 or errors != {expected_error}:
            raise RuntimeError(f"Unexpected result for {label}: {details}")
        print(f"{label}: REJECT (error {expected_error})")


def main(folder: Path) -> None:
    # Refuse to overwrite an existing directory, even an empty one.
    folder.mkdir(mode=0o700)
    old_umask = os.umask(0o077)
    try:
        (folder / "lab.cnf").write_text(CONFIG, encoding="utf-8")
        require_success(
            folder, "req", "-new", "-x509", "-newkey", "rsa:2048",
            "-noenc", "-sha256", "-keyout", "root.key", "-out", "root.pem",
            "-subj", "/CN=Lesson Root", "-days", "3650", "-set_serial", "1",
            "-config", "lab.cnf", "-extensions", "root"
        )
        for name, subject, issuer, serial, days, extension in [
            ("intermediate", "Lesson Intermediate", "root", "2", "365", "intermediate"),
            ("server", "shop.example.test", "intermediate", "3", "7", "server"),
        ]:
            require_success(
                folder, "req", "-new", "-newkey", "rsa:2048", "-noenc",
                "-sha256", "-keyout", f"{name}.key", "-out", f"{name}.csr",
                "-subj", f"/CN={subject}", "-config", "lab.cnf"
            )
            require_success(
                folder, "x509", "-req", "-in", f"{name}.csr",
                "-CA", f"{issuer}.pem", "-CAkey", f"{issuer}.key",
                "-set_serial", serial, "-days", days, "-sha256",
                "-extfile", "lab.cnf", "-extensions", extension,
                "-out", f"{name}.pem"
            )
        (folder / "offered-chain.pem").write_bytes(
            (folder / "intermediate.pem").read_bytes()
            + (folder / "root.pem").read_bytes()
        )
        trust = ["-CAfile", "root.pem"]
        chain = ["-untrusted", "intermediate.pem"]
        identity = ["-purpose", "sslserver", "-verify_hostname", "shop.example.test"]
        check_case(folder, "complete chain", None, *trust, *chain, *identity)
        check_case(folder, "missing intermediate", 20, *trust, *identity)
        check_case(folder, "wrong hostname", 62, *trust, *chain,
                   "-purpose", "sslserver", "-verify_hostname", "billing.example.test")
        future = str(int(time.time()) + 30 * 24 * 60 * 60)
        check_case(folder, "expired leaf", 10, *trust, *chain, *identity,
                   "-attime", future)
        check_case(folder, "peer-supplied root only", 19,
                   "-untrusted", "offered-chain.pem", *identity)
        check_case(folder, "wrong purpose", 26, *trust, *chain,
                   "-purpose", "sslclient", "-verify_hostname", "shop.example.test")
    finally:
        os.umask(old_umask)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 chain_lab.py /absolute/path/to/new/lab-directory")
    main(Path(sys.argv[1]).resolve())
