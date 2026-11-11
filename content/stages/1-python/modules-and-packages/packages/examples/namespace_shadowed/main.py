from pathlib import Path
import sys

root = Path(__file__).resolve().parent
sys.path[:0] = [str(root / "weather_root"), str(root / "maps_root")]

import fieldtools

print(len(fieldtools.__path__))
print(fieldtools.__file__.endswith("__init__.py"))
try:
    import fieldtools.weather
except ImportError as error:
    print(error)
import fieldtools.maps

print(fieldtools.maps.LABEL)
