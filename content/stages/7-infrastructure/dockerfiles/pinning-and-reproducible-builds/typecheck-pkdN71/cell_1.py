from hashlib import sha256

approved = b"dependency version 1\n"
unchanged = b"dependency version 1\n"
modified = b"dependency version 1 \n"
expected = sha256(approved).hexdigest()
print("unchanged accepted:", sha256(unchanged).hexdigest() == expected)
print("modified accepted:", sha256(modified).hexdigest() == expected)
print("hex digits:", len(expected))
