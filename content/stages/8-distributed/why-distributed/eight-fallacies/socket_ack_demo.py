import socket
import time

# Part 1: the peer accepts the connection but never calls recv().
listener = socket.socket()
listener.bind(("127.0.0.1", 0))
listener.listen(1)
client = socket.create_connection(listener.getsockname())
peer, _ = listener.accept()

request = b"reserve A7"
client.sendall(request)  # returns when the kernel has accepted the bytes
print("part 1: sendall returned; peer application has read 0 bytes")
peer.settimeout(0.2)
print("part 1: peer now reads:", peer.recv(100))

# Part 2: the peer closes while unread data is pending, so the OS resets.
client.sendall(request)  # peer will never read this
print("part 2: sendall returned; the peer is about to close without reading")
peer.close()  # unread bytes at close make the OS send a reset
time.sleep(0.2)
try:
    client.sendall(request)
    print("part 2: send after close: no error")
except OSError as error:
    print("part 2: send after close raised", type(error).__name__)
time.sleep(0.2)
for label in ("later send", "recv"):
    try:
        if label == "recv":
            client.recv(100)
        else:
            client.sendall(request)
        print(f"part 2: {label}: no error")
    except OSError as error:
        print(f"part 2: {label} raised", type(error).__name__)
