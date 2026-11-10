quantity = 2
unit_cents = 1200
base_cents = quantity * unit_cents
delivery_cents = 400 if base_cents < 3000 else 0
print(base_cents, delivery_cents, base_cents + delivery_cents)
