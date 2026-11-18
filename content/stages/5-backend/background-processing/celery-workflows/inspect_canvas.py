"""Inspect Canvas descriptions before executing the report locally."""

from celery import chain, chord

from workflows import add_fee, app, make_report, subtotal


def main() -> None:
    app.conf.update(
        broker_url="memory://",
        result_backend="cache+memory://",
        task_always_eager=True,
        task_eager_propagates=True,
    )
    chain_sig = chain(subtotal.s([3, 4]), add_fee.s(2))
    workflow = chord(
        [chain_sig, chain(subtotal.s([5, 6]), add_fee.s(2))],
        make_report.s("daily"),
    )
    print(repr(workflow))
    print(dict(chain_sig))
    print("chain options:", chain_sig.options)
    print(workflow.apply_async().get())


if __name__ == "__main__":
    main()
