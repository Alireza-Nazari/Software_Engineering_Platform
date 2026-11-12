import mmap
import resource

size = 16 * 1024 * 1024
page_size = mmap.PAGESIZE
with mmap.mmap(
    -1, size,
    flags=mmap.MAP_PRIVATE | mmap.MAP_ANON,
    prot=mmap.PROT_READ | mmap.PROT_WRITE,
) as memory:
    results: list[tuple[int, int]] = []
    for value in (1, 2):
        before = resource.getrusage(resource.RUSAGE_SELF)
        for offset in range(0, size, page_size):
            memory[offset] = value
        after = resource.getrusage(resource.RUSAGE_SELF)
        results.append((
            after.ru_minflt - before.ru_minflt,
            after.ru_majflt - before.ru_majflt,
        ))
    print("page size:", page_size)
    print("pages touched per pass:", size // page_size)
    for pass_number, (minor, major) in enumerate(results, start=1):
        print(f"pass {pass_number}: minor={minor}, major={major}")
    print("first and last:", memory[0], memory[size - page_size])
