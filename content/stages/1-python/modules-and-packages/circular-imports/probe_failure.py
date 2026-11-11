import sys
import traceback
from pathlib import Path

try:
    import broken_orders
    print(broken_orders.checkout(7))
except ImportError as error:
    for frame in traceback.extract_tb(error.__traceback__):
        print(f"{Path(frame.filename).name}:{frame.lineno}: {frame.line}")
    # Drop the path and suggestion suffix so the diagnostic is reproducible.
    print(f"ImportError: {str(error).split(' (')[0]}")
    print("orders cached:", "broken_orders" in sys.modules)
    print("receipts cached:", "broken_receipts" in sys.modules)
