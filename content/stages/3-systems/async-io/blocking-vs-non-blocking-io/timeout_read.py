import socket

reader, writer = socket.socketpair()
with reader, writer:
    reader.settimeout(0.02)
    print("calling recv")
    try:
        reader.recv(1)
    except TimeoutError:
        print("read timed out without data")
    print("caller continues")
