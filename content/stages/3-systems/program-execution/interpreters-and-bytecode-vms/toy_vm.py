def run(code: bytes, trace: bool = False) -> int:
    pc = 0
    stack: list[int] = []
    while pc < len(code):
        start = pc
        opcode = code[pc]
        pc += 1
        if opcode == 1:  # PUSH8 has one operand byte.
            if pc >= len(code):
                raise ValueError("truncated PUSH8")
            stack.append(code[pc])
            pc += 1
        elif opcode == 2:
            if len(stack) < 2:
                raise ValueError("SUB needs two values")
            right = stack.pop()
            left = stack.pop()
            stack.append(left - right)
        elif opcode == 0:
            if len(stack) != 1 or pc != len(code):
                raise ValueError("HALT needs one result and no trailing bytes")
            result = stack.pop()
            if trace:
                print(f"at={start} op={opcode} next={pc} stack={stack}")
            return result
        else:
            raise ValueError(f"unknown opcode {opcode}")
        if trace:
            print(f"at={start} op={opcode} next={pc} stack={stack}")
    raise ValueError("missing HALT")

if __name__ == "__main__":
    program = bytes([1, 9, 1, 4, 2, 0])
    print("result:", run(program, trace=True))
    print("again:", run(program))
    try:
        run(bytes([1]))
    except ValueError as error:
        print("rejected:", error)
