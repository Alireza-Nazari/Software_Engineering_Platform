"""Local execution checks task logic, never delivery or countdown timing."""
from tasks import receipt

result = receipt.apply(args=(42,))
print(result.state, result.get())
failed = receipt.apply(args=(-1,))
print(failed.state, type(failed.result).__name__)
