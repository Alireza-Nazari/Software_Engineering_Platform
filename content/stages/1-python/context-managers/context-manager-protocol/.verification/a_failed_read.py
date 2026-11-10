from io import StringIO

stream = StringIO("not a number")
try:
    with stream as source:
        print("same object:", source is stream)
        int(source.read())
except ValueError:
    print("conversion failed")
print("closed:", stream.closed)
