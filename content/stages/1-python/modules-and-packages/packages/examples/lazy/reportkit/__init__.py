import importlib
from types import ModuleType

from reportkit.totals import total as total

__all__ = ["total"]


def __getattr__(name: str) -> ModuleType:
    if name == "charts":
        return importlib.import_module("reportkit.charts")
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
