import socket
import threading
import time

stored: list[bytes] = []

def server(listener: socket.socket) -> None:
    while True:
        conn, _ = listener.accept()
        stored.append(conn.recv(100))  # the side effect happens here
        conn.sendall(b"confirmed")
        conn.close()

def proxy(listener: socket.socket, upstream: tuple, drop_reply: bool) -> None:
    while True:
        conn, _ = listener.accept()
        request = conn.recv(100)
        up = socket.create_connection(upstream)
        up.sendall(request)
        reply = up.recv(100)
        time.sleep(0.1)  # injected delay
        if not drop_reply:
            conn.sendall(reply)  # forward the reply
        # fault: otherwise swallow the reply and never answer
        up.close()

def listen() -> socket.socket:
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    s.listen(5)
    return s

real = listen()
faulty = listen()
threading.Thread(target=server, args=(real,), daemon=True).start()
threading.Thread(target=proxy, args=(faulty, real.getsockname(), True),
                 daemon=True).start()

client = socket.create_connection(faulty.getsockname())
client.settimeout(0.5)
client.sendall(b"reserve A7")
try:
    print("client got:", client.recv(100))
except TimeoutError:
    print("client: timeout, outcome unknown")
print("server stored:", len(stored), "reservation(s)")
