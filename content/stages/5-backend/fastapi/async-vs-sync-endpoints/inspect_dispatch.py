from inspect import getsource

from fastapi.routing import run_endpoint_function

for line in getsource(run_endpoint_function).splitlines():
    if "return await" in line:
        print(line.strip())
