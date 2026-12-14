import os

from parking import fee_cents, parse_rates

TEXT = """
# Elm Street garage
hourly_cents = 400
daily_cap_cents = 2500
"""

rates = parse_rates(TEXT, dict(os.environ))
print(rates)
for minutes in (10, 90, 600):
    print(minutes, "minutes ->", fee_cents(minutes, rates), "cents")
