class QuoteUnavailable(RuntimeError):
    pass

class CarrierOffline(RuntimeError):
    pass

class CarrierResponseError(RuntimeError):
    pass

class LegacyCarrier:
    def __init__(self, online: bool = True) -> None:
        self.online = online

    def estimate(self, kilograms: int) -> tuple[str, int]:
        if not self.online:
            raise CarrierOffline("carrier offline")
        if kilograms > 20:
            return "too-heavy", 0
        return "ok", 400 + 100 * kilograms

class CarrierAdapter:
    def __init__(self, carrier: LegacyCarrier) -> None:
        self._carrier = carrier

    def quote(self, grams: int) -> int:
        if type(grams) is not int:
            raise TypeError("grams must be an integer")
        if grams <= 0:
            raise ValueError("grams must be positive")
        kilograms = (grams + 999) // 1000
        try:
            status, cents = self._carrier.estimate(kilograms)
        except CarrierOffline as error:
            raise QuoteUnavailable("carrier unavailable") from error
        if status not in ("ok", "too-heavy") or cents < 0:
            raise CarrierResponseError("invalid carrier response")
        if status == "too-heavy":
            raise QuoteUnavailable("parcel exceeds carrier limit")
        return cents

def main() -> None:
    shipping = CarrierAdapter(LegacyCarrier())
    print("quote:", shipping.quote(1001))
    try:
        shipping.quote(20001)
    except QuoteUnavailable as error:
        print("declined:", error)
    try:
        CarrierAdapter(LegacyCarrier(online=False)).quote(1000)
    except QuoteUnavailable as error:
        print("offline:", error)
        print("cause:", type(error.__cause__).__name__)

if __name__ == "__main__":
    main()
