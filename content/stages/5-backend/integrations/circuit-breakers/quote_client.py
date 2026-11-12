import pybreaker
from tenacity import Retrying, retry_if_exception_type, stop_after_attempt, wait_none


class InvalidDestination(Exception):
    """The request needs correction; this is not a provider outage."""


class QuoteClient:
    def __init__(self) -> None:
        self.attempts = 0
        self.breaker = pybreaker.CircuitBreaker(
            fail_max=2, reset_timeout=60, exclude=[InvalidDestination], name="quotes"
        )
        self.retries = Retrying(
            retry=retry_if_exception_type(TimeoutError),
            stop=stop_after_attempt(3), wait=wait_none(), reraise=True,
        )

    def _send(self, destination: str) -> int:
        self.attempts += 1
        if destination == "healthy":
            return 1250
        if destination == "invalid":
            raise InvalidDestination("correct the destination")
        # A deterministic stand-in for an HTTP client with its own timeout.
        raise TimeoutError("provider did not reply")

    def quote(self, destination: str) -> str:
        try:
            cents = self.retries(self.breaker.call, self._send, destination)
        except InvalidDestination:
            return "correct destination"
        except (TimeoutError, pybreaker.CircuitBreakerError):
            return "quote unavailable"
        return f"quote: {cents} cents"


client = QuoteClient()  # Reuse this client across application requests.
for destination in ["healthy", "invalid", "valid", "valid"]:
    print(client.quote(destination), client.breaker.current_state, client.attempts)
