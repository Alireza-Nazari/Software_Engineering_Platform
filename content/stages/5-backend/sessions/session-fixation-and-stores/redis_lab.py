"""Run an isolated session-store demonstration with Redis and redis-cli installed.

Run from any directory with Python 3.13 on macOS or Linux (not Windows). No Python
packages are required. The socket lives in a short-named temporary directory under the
system temp location, so the source tree is never written to. Redis opens no TCP port
and saves no data.
"""

import json
from pathlib import Path
import secrets
import subprocess
import tempfile
import time


# EVAL passes declared keys as KEYS and other arguments as ARGV.
# This demo targets one standalone Redis server, not Redis Cluster.
ROTATE = """
if redis.call('EXISTS', KEYS[1]) == 0 then
    return 'missing-old'
end
local created = redis.call('SET', KEYS[2], ARGV[1], 'NX', 'EX', ARGV[2])
if not created then
    return 'collision'
end
redis.call('DEL', KEYS[1])
return 'rotated'
"""


def main() -> None:
    # Unix socket paths are limited to about 100 characters, so keep the name short
    # and fall back to /tmp when the system temp directory path is long (macOS).
    base = tempfile.gettempdir()
    if len(base) > 60:
        base = "/tmp"
    with tempfile.TemporaryDirectory(prefix="rl-", dir=base) as work:
        socket_path = str(Path(work) / "redis.sock")
        with subprocess.Popen(
            [
                "redis-server", "--port", "0", "--unixsocket", socket_path,
                "--unixsocketperm", "700", "--save", "", "--appendonly", "no",
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        ) as server:
            try:
                def command(*args: str) -> str:
                    result = subprocess.run(
                        ["redis-cli", "-s", socket_path, "--raw", *args],
                        check=True, capture_output=True, text=True, timeout=5,
                    )
                    return result.stdout.strip()

                for _ in range(100):
                    if server.poll() is not None:
                        raise RuntimeError("The isolated Redis server could not start")
                    if Path(socket_path).exists():
                        try:
                            if command("PING") == "PONG":
                                break
                        except subprocess.CalledProcessError:
                            pass
                    time.sleep(0.02)
                else:
                    raise TimeoutError("Redis did not become ready")

                old = "session:" + secrets.token_urlsafe(32)
                new = "session:" + secrets.token_urlsafe(32)
                anonymous = json.dumps({"user_id": None})
                # The caller has already verified the credentials for u42.
                authenticated = json.dumps({"user_id": "u42"})
                assert command("SET", old, anonymous, "NX", "EX", "300") == "OK"
                print("anonymous stored:", command("EXISTS", old) == "1")

                result = command("EVAL", ROTATE, "2", old, new, authenticated, "300")
                assert result == "rotated"
                print("login:", result)
                print("old key missing:", command("EXISTS", old) == "0")
                print("separate client reads new record:", json.loads(command("GET", new))["user_id"])
                print("positive TTL:", 0 < int(command("TTL", new)) <= 300)

                # Reusing the consumed anonymous session cannot mint another login.
                again = "session:" + secrets.token_urlsafe(32)
                print("second rotation:", command(
                    "EVAL", ROTATE, "2", old, again, authenticated, "300",
                ))
                assert command("EXISTS", again) == "0"

                print("logout deleted:", command("DEL", new))
                # A late request must not recreate the revoked session.
                print("late save rejected:", command(
                    "SET", new, authenticated, "XX", "KEEPTTL",
                ) == "")
                print("missing TTL:", command("TTL", new))

                # Demonstrate a TTL-removal bug, then clean up the demo key.
                assert command("SET", "session:demo", anonymous, "EX", "300") == "OK"
                assert command("SET", "session:demo", anonymous) == "OK"
                print("plain SET removed expiry:", command("TTL", "session:demo"))
                command("DEL", "session:demo")
            finally:
                server.terminate()
                try:
                    server.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    server.kill()
                    server.wait()


if __name__ == "__main__":
    main()
