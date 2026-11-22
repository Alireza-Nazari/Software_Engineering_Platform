from delivery_pb2 import Delivery


def wrong_limit(message: Delivery) -> int:
    return message.retry_limit or 3


def effective_limit(message: Delivery) -> int:
    return message.retry_limit if message.HasField("retry_limit") else 3


if __name__ == "__main__":
    for label, message in [("omitted", Delivery()), ("zero", Delivery(retry_limit=0))]:
        received = Delivery.FromString(message.SerializeToString())
        print(label, received.retry_limit, received.HasField("retry_limit"))
        print("wrong:", wrong_limit(received), "fixed:", effective_limit(received))
