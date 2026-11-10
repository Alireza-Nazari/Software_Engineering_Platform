def receipt(number: int) -> str:
    # checkout() calls this only after both modules finish importing.
    from local_orders import PREFIX

    return f"{PREFIX} #{number}"
