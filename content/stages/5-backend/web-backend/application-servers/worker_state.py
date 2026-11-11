"""Show that spawned worker processes do not share a module-level list."""

import multiprocessing as mp

visits: list[str] = []


def visit(label: str) -> None:
    visits.append(label)
    print(f"{label}: {len(visits)}", flush=True)


if __name__ == "__main__":
    context = mp.get_context("spawn")
    for label in ("worker A", "worker B"):
        worker = context.Process(target=visit, args=(label,))
        worker.start()
        worker.join()
        if worker.exitcode != 0:
            raise RuntimeError("Worker failed")
    print(f"parent: {len(visits)}")
