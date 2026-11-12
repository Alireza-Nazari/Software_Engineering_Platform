"""A fake supplier SDK: the kind of library a provider publishes for you."""

import httpx


class APIError(Exception):
    def __init__(self, status: int) -> None:
        self.status = status
        super().__init__(f"HTTP {status}")


class NotFoundError(APIError):
    pass


class APIConnectionError(Exception):
    pass


class APIDecodeError(Exception):
    """The SDK's own error for a success body it cannot turn into an SDKProduct."""


class SDKProduct:
    def __init__(self, item_code: str, units_available: int) -> None:
        self.item_code, self.units_available = item_code, units_available


class _Products:
    def __init__(self, http: httpx.Client) -> None:
        self._http = http

    def retrieve(self, sku: str) -> SDKProduct:
        try:
            r = self._http.get(f"products/{sku}", params={"locale": "en-US"})
        except (httpx.TimeoutException, httpx.NetworkError,
                httpx.RemoteProtocolError, httpx.ProxyError) as exc:
            raise APIConnectionError(str(exc)) from exc
        if r.status_code == 404:
            raise NotFoundError(404)
        if r.status_code != 200:
            raise APIError(r.status_code)
        try:
            body = r.json()
            return SDKProduct(body["item_code"], body["units_available"])  # ignores extra keys
        except (ValueError, KeyError, TypeError) as exc:  # not JSON, missing key, not an object
            raise APIDecodeError(str(exc)) from exc       # (it still does not check the types)


class CatalogSDK:
    def __init__(self, api_key: str, transport: httpx.BaseTransport | None = None) -> None:
        self._http = httpx.Client(
            base_url="https://catalog.example/v1/", timeout=2.0, transport=transport,
            headers={"Authorization": f"Bearer {api_key}"})
        self.products = _Products(self._http)

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> "CatalogSDK":
        return self

    def __exit__(self, *exc_info: object) -> None:
        self.close()
