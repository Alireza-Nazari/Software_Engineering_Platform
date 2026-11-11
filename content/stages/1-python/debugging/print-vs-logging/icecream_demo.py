from icecream import ic

ic.configureOutput(outputFunction=print, includeContext=False)
count = 3
eligible = ic(count >= 3)
ic.disable()
ic(count + 1)
ic.enable()
print(f"eligible={eligible}")
