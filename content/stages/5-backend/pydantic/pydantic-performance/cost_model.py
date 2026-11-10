preparation_us = 30
validation_us = 5
payloads = 100
rebuilt_us = payloads * (preparation_us + validation_us)
reused_us = preparation_us + payloads * validation_us
print("rebuild:", rebuilt_us, "microseconds")
print("reuse:", reused_us, "microseconds")
print("saved:", rebuilt_us - reused_us, "microseconds")
