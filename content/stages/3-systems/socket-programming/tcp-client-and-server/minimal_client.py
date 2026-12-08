"""Send one ASCII request, end writes, and read the complete reply."""

import socket

with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as client:
    client.settimeout(5)
    client.connect(("127.0.0.1", 65432))
    client.sendall(b"hello")
    client.shutdown(socket.SHUT_WR)
    reply = bytearray()
    while True:
        chunk = client.recv(1024)
        if not chunk:
            break
        reply.extend(chunk)
        if len(reply) > 1024:
            raise ValueError("reply too large")
    print("reply:", reply.decode("ascii"))
