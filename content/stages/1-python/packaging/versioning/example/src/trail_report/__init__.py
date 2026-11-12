"""Report the version of the installed trail-report distribution."""

from importlib.metadata import version

__version__: str = version("trail-report")
