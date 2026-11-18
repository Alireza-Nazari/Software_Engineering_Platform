"""Explore argument flow locally. This does not test workers or Redis."""

from celery import chain, chord, group

from workflows import add_fee, app, label_only, make_report, subtotal


def main() -> None:
    app.conf.update(
        broker_url="memory://",
        result_backend="cache+memory://",
        task_always_eager=True,
        task_eager_propagates=True,
    )
    sig = subtotal.s([3, 4])
    print("signature:", sig.task, sig.args)
    print("chain:", chain(sig, add_fee.s(2)).apply_async().get())
    independent = group(subtotal.s([3, 4]), subtotal.s([5, 6]))
    print("group:", independent.apply_async().get())
    header = group(subtotal.s([3, 4]), subtotal.s([5, 6]))
    print("chord:", chord(header, make_report.s("daily")).apply_async().get())
    labeled = chain(subtotal.s([3, 4]), label_only.si("ready"))
    print("immutable:", labeled.apply_async().get())


if __name__ == "__main__":
    main()
