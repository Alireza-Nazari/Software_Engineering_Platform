"""Inspect the CPython 3.13 build and its current GIL state."""

import platform
import sys
import sysconfig

print("implementation:", platform.python_implementation())
print("version:", platform.python_version())
print("free-threaded build:", sysconfig.get_config_var("Py_GIL_DISABLED") == 1)
print("GIL enabled:", sys._is_gil_enabled())
