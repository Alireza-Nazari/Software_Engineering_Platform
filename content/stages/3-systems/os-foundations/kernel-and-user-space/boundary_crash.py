import subprocess
import sys

code = "import ctypes; ctypes.string_at(0xffffff8000000000, 1)"
child = subprocess.run([sys.executable, "-c", code], capture_output=True)
print("child return code:", child.returncode)
print("parent still running")
