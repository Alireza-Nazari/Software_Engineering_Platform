from dataclasses import dataclass


@dataclass(frozen=True)
class ShippingPolicy:
    free_at: int = 7500
    flat_fee: int = 500

    def quote(self, subtotal: int) -> int:
        if subtotal < 0:
            raise ValueError("subtotal must be non-negative")
        return 0 if subtotal >= self.free_at else self.flat_fee


def checkout_total(subtotal: int, policy: ShippingPolicy) -> int:
    return subtotal + policy.quote(subtotal)


def confirmation(subtotal: int, policy: ShippingPolicy) -> str:
    return f"Shipping: {policy.quote(subtotal)} cents"


policy = ShippingPolicy()
for subtotal, fee in ((0, 500), (7499, 500), (7500, 0), (7501, 0)):
    assert checkout_total(subtotal, policy) == subtotal + fee
    assert confirmation(subtotal, policy) == f"Shipping: {fee} cents"
try:
    checkout_total(-1, policy)
except ValueError as error:
    print(error)
else:
    raise AssertionError("negative subtotal was accepted")
print(checkout_total(6000, policy))
print(confirmation(6000, policy))
print("4 boundary cases passed through both entry points")
