import multiprocessing as mp


def work(n: int) -> int:
    return n * n


ctx = mp.get_context("spawn")
child = ctx.Process(target=work, args=(3,))
child.start()
child.join()
print("done")
