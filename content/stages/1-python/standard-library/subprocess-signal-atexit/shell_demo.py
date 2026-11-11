import subprocess

name = input("file name: ")
subprocess.run(f"ls -l {name}", shell=True, check=True)
