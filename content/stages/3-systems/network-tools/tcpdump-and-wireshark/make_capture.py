"""Write a deterministic Ethernet/IPv4 capture; never open a network socket.

Run with Python 3.13: python3 make_capture.py lab.pcap
The two addresses are documentation addresses, not destinations to contact.
"""

import ipaddress
from pathlib import Path
import struct
import sys


CLIENT = ipaddress.IPv4Address("192.0.2.10").packed
SERVER = ipaddress.IPv4Address("198.51.100.20").packed
CLIENT_MAC = bytes.fromhex("020000000010")
SERVER_MAC = bytes.fromhex("020000000020")
REQUEST = b"GET /health HTTP/1.1\r\nHost: lab.test\r\nConnection: close\r\n\r\n"
RESPONSE = b"HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nOK\n"


def checksum(data: bytes) -> int:
    """Internet checksum: sum 16-bit words, fold carries, complement."""
    if len(data) % 2:
        data += b"\x00"
    total: int = sum(struct.unpack(f"!{len(data) // 2}H", data))
    while total >> 16:
        total = (total & 0xFFFF) + (total >> 16)
    return (~total) & 0xFFFF


def frame(src: bytes, dst: bytes, protocol: int, transport: bytes) -> bytes:
    """Wrap transport bytes in IPv4 and Ethernet; omit the Ethernet FCS."""
    ip = struct.pack("!BBHHHBBH4s4s", 0x45, 0, 20 + len(transport), 0,
                     0x4000, 64, protocol, 0, src, dst)
    ip = ip[:10] + struct.pack("!H", checksum(ip)) + ip[12:]
    src_mac, dst_mac = (CLIENT_MAC, SERVER_MAC) if src == CLIENT else (SERVER_MAC, CLIENT_MAC)
    packet = dst_mac + src_mac + b"\x08\x00" + ip + transport
    # Ethernet padding is outside the IP packet, so it is not TCP payload.
    return packet.ljust(60, b"\x00")


def tcp(from_client: bool, seq: int, ack: int, flags: int,
        payload: bytes = b"", service_port: int = 8080) -> bytes:
    src, dst = (CLIENT, SERVER) if from_client else (SERVER, CLIENT)
    sport, dport = (50000, service_port) if from_client else (service_port, 50000)
    segment = struct.pack("!HHIIBBHHH", sport, dport, seq, ack,
                          0x50, flags, 4096, 0, 0) + payload
    pseudo = struct.pack("!4s4sBBH", src, dst, 0, 6, len(segment))
    segment = segment[:16] + struct.pack("!H", checksum(pseudo + segment)) + segment[18:]
    return frame(src, dst, 6, segment)


def udp_probe() -> bytes:
    payload = b"probe"
    datagram = struct.pack("!HHHH", 50001, 8080, 8 + len(payload), 0) + payload
    pseudo = struct.pack("!4s4sBBH", CLIENT, SERVER, 0, 17, len(datagram))
    value = checksum(pseudo + datagram) or 0xFFFF
    datagram = datagram[:6] + struct.pack("!H", value) + datagram[8:]
    return frame(CLIENT, SERVER, 17, datagram)


def build_capture() -> bytes:
    c_next, s_next = 1001 + len(REQUEST), 7001 + len(RESPONSE)
    packets = [
        tcp(True, 1000, 0, 0x02),                 # SYN
        tcp(False, 7000, 1001, 0x12),            # SYN + ACK
        tcp(True, 1001, 7001, 0x10),             # ACK
        tcp(True, 1001, 7001, 0x18, REQUEST),     # request
        tcp(False, 7001, c_next, 0x18, RESPONSE), # response
        tcp(True, c_next, s_next, 0x10),         # acknowledge response
        tcp(False, s_next, c_next, 0x11),        # server FIN
        tcp(True, c_next, s_next + 1, 0x10),
        tcp(True, c_next, s_next + 1, 0x11),      # client FIN
        tcp(False, s_next + 1, c_next + 1, 0x10),
        udp_probe(),
        tcp(True, 9000, 0, 0x02, service_port=9090),
    ]
    # Little-endian pcap 2.4, microseconds, snapshot length 65535, Ethernet.
    capture = bytearray(struct.pack("<IHHIIII", 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1))
    for index, packet in enumerate(packets):
        capture.extend(struct.pack("<IIII", 1700000000, index * 10000,
                                   len(packet), len(packet)))
        capture.extend(packet)
    return bytes(capture)


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: python3 make_capture.py OUTPUT.pcap")
    capture = build_capture()
    # Exclusive creation prevents accidentally replacing an existing capture.
    path = Path(sys.argv[1])
    try:
        with path.open("xb") as output:
            output.write(capture)
    except FileExistsError:
        raise SystemExit(f"{path} already exists; choose a new filename")
    print(f"Wrote 12 packets ({len(capture)} bytes).")


if __name__ == "__main__":
    main()
