import signal
import socket
from types import FrameType

reader, writer = socket.socketpair()
writer.setblocking(False)
signal.set_wakeup_fd(writer.fileno())

def ignore(signum: int, frame: FrameType | None) -> None:
    pass

signal.signal(signal.SIGUSR1, ignore)
signal.raise_signal(signal.SIGUSR1)

number = reader.recv(1)[0]
print("byte on the socket:", number == signal.SIGUSR1)
print("which signal:", signal.Signals(number).name)
