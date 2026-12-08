"""One request per connection; the client's write shutdown ends the request."""

import socket

with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
    listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    listener.bind(("127.0.0.1", 65432))
    listener.listen(1)
    listener.settimeout(30)
    print("ready", flush=True)
    conn, peer = listener.accept()
    with conn:
        conn.settimeout(5)
        request = bytearray()
        while True:
            chunk = conn.recv(1024)
            if not chunk:
                break
            request.extend(chunk)
            if len(request) > 1024:
                raise ValueError("request too large")
        text = request.decode("ascii")
        conn.sendall(text.upper().encode("ascii"))
        print("request:", text)
