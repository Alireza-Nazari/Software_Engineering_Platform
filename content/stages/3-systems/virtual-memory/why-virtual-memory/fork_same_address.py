"""Observe 'same address, different data' with a real fork (macOS/Linux)."""

import os

obj = [10]
addr_before_fork = id(obj)

pid = os.fork()
if pid == 0:  # child process
    print("child  same id before write:", id(obj) == addr_before_fork, flush=True)
    obj[0] = 99
    print("child  same id after write :", id(obj) == addr_before_fork, "value", obj[0], flush=True)
    os._exit(0)

os.waitpid(pid, 0)  # parent waits for the child
print("parent same id after child  :", id(obj) == addr_before_fork, "value", obj[0])
