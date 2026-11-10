"""Deterministic acknowledgment model; all input times are milliseconds."""


def ack_latency(local_ms: int, one_way_ms: int,
                apply_ms: int, wait_for_remote: bool) -> int:
    if wait_for_remote:
        return local_ms + 2 * one_way_ms + apply_ms
    return local_ms


if __name__ == "__main__":
    print("async ack:", ack_latency(4, 40, 3, False), "ms")
    print("remote-applied ack:", ack_latency(4, 40, 3, True), "ms")
