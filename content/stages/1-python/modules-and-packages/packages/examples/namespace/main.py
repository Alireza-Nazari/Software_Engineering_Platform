from pathlib import Path
import sys

root = Path(__file__).resolve().parent
sys.path[:0] = [str(root / "weather_root"), str(root / "maps_root")]

import fieldtools.weather
import fieldtools.maps

print(fieldtools.weather.LABEL, fieldtools.maps.LABEL)
print(len(fieldtools.__path__))
print(getattr(fieldtools, "__file__", None) is None)
