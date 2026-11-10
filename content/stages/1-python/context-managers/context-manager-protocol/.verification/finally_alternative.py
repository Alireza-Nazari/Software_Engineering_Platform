from io import StringIO

source = StringIO("42")
try:
    print(int(source.read()))
finally:
    source.close()
print("closed:", source.closed)
