from threading import Lock

lock = Lock()
lock.acquire()
try:
    print(lock.acquire(timeout=0.1))
finally:
    lock.release()
