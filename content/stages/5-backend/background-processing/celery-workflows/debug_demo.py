"""Reproduce and diagnose an unwanted forwarded argument."""

from celery import chain

from workflows import app, label_only, subtotal


def main() -> None:
    app.conf.update(
        broker_url="memory://",
        result_backend="cache+memory://",
        task_always_eager=True,
        task_eager_propagates=True,
    )
    next_step = label_only.s("ready")
    print("stored arguments:", next_step.args)
    try:
        chain(subtotal.s([3, 4]), next_step).apply_async()
    except TypeError:
        print("bug: label_only would receive (7, 'ready')")
    fixed = chain(subtotal.s([3, 4]), label_only.si("ready"))
    print("fixed:", fixed.apply_async().get())


if __name__ == "__main__":
    main()
