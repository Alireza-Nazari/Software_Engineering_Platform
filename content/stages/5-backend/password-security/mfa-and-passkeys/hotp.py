import hashlib
import hmac
import struct


def hotp(key: bytes, counter: int, digits: int = 6) -> str:
    message = struct.pack(">Q", counter)  # 8-byte big-endian counter
    mac = hmac.new(key, message, hashlib.sha1).digest()  # 20 bytes
    offset = mac[-1] & 0x0F  # dynamic truncation: last nibble picks a start
    chunk = struct.unpack(">I", mac[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(chunk % 10**digits).zfill(digits)


key = b"12345678901234567890"  # RFC 6238 SHA-1 test key
step = 59 // 30
print("step:", step)
print(hotp(key, step, digits=8))
print(hotp(key, step))
