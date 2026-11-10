import reportkit

def selected_names() -> list[str]:
    namespace: dict[str, object] = {}
    exec("from reportkit import *", namespace)
    return sorted(name for name in namespace if not name.startswith("__"))

print(selected_names())
vars(reportkit)["__all__"] = []
print(selected_names())
del vars(reportkit)["__all__"]
print(selected_names())
