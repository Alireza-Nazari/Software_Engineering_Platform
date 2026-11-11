"""Show that a spawned worker cannot mutate its parent's ordinary list."""

import multiprocessing as mp


def append_score(scores: list[int]) -> None:
    scores.append(9)
    print("child:", scores, flush=True)


def main() -> None:
    scores = [4]
    ctx = mp.get_context("spawn")
    child = ctx.Process(target=append_score, args=(scores,))
    child.start()
    child.join()
    print("parent:", scores)
    print("exit code:", child.exitcode)
    child.close()


if __name__ == "__main__":
    main()
