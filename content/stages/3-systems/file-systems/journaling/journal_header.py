"""Decode a constructed JBD2 header, not a captured or validated transaction."""

header = bytes.fromhex("c0 3b 39 98 00 00 00 02 00 00 00 0c")
print("header bytes:", len(header))
print("magic:", hex(int.from_bytes(header[0:4], "big")))
print("block type:", int.from_bytes(header[4:8], "big"))
print("transaction:", int.from_bytes(header[8:12], "big"))
