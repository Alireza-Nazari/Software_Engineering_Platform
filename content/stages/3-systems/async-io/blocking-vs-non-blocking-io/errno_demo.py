import errno
import socket
import sys

reader, writer = socket.socketpair()
with reader, writer:
    reader.setblocking(False)
    try:
        reader.recv(8)
    except BlockingIOError as exc:
        assert exc.errno is not None
        print("errno:", exc.errno, errno.errorcode[exc.errno])
        print("message:", exc.strerror)
    reader.settimeout(0.02)
    print("timeout mode: gettimeout =", reader.gettimeout(), "getblocking =", reader.getblocking())
print("platform:", sys.platform)
