program: list[tuple[str, int, int]] = [
    ("ADD", 2, 0),
    ("SUB", 0, 1),
    ("JNZ", 0, 0),
    ("HALT", 0, 0),
]
registers = [2, 1, 0]
pc = 0

for step in range(20):
    if not 0 <= pc < len(program):
        raise ValueError("PC is outside the program")
    operation, first, second = program[pc]
    if operation == "HALT":
        print(f"pc={pc} HALT regs={registers}")
        break
    next_pc = pc + 1
    if operation == "ADD":
        registers[first] = (registers[first] + registers[second]) & 0xFF
    elif operation == "SUB":
        registers[first] = (registers[first] - registers[second]) & 0xFF
    elif operation == "JNZ":
        if registers[first] != 0:
            next_pc = second
    else:
        raise ValueError(f"unknown operation: {operation}")
    print(f"pc={pc} {operation} -> regs={registers}, next={next_pc}")
    pc = next_pc
else:
    raise RuntimeError("instruction limit reached")
