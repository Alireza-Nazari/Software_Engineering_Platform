from websockets.sync.client import connect


if __name__ == "__main__":
    with connect("ws://127.0.0.1:8000/ws", open_timeout=5, close_timeout=5) as socket:
        socket.send("from the network")
        print(socket.recv(timeout=5))
