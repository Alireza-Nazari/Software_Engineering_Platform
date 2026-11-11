import threading

def worker() -> None:
    import slowpkg

threads = [threading.Thread(target=worker) for _ in range(3)]
for t in threads:
    t.start()
for t in threads:
    t.join()
print("all imports finished")
