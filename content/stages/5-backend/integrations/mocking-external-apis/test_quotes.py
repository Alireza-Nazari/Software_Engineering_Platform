from collections.abc import Iterator

import httpx
import pytest
import requests
import respx
import responses
from responses import matchers


def quote(client: httpx.Client, country: str) -> int:
    response = client.get("/quote", params={"country": country}, timeout=2.0)
    response.raise_for_status()
    cents = response.json()["cents"]
    if type(cents) is not int or cents < 0:
        raise ValueError("invalid quote")
    return cents


@pytest.mark.respx(assert_all_called=True)
def test_quote_us(respx_mock: respx.MockRouter) -> None:
    route = respx_mock.get(
        "https://shipping.example/quote", params__eq={"country": "US"}
    ).mock(return_value=httpx.Response(200, json={"cents": 700}))
    with httpx.Client(base_url="https://shipping.example", trust_env=False) as client:
        assert quote(client, "US") == 700
    assert route.call_count == 1


def test_wrong_country_is_rejected(respx_mock: respx.MockRouter) -> None:
    respx_mock.get(
        "https://shipping.example/quote", params__eq={"country": "US"}
    ).mock(return_value=httpx.Response(200, json={"cents": 700}))
    with httpx.Client(base_url="https://shipping.example", trust_env=False) as client:
        with pytest.raises(AssertionError):
            quote(client, "CA")


def quote_by_weight(session: requests.Session, grams: int) -> int:
    response = session.post(
        "https://shipping.example/quote", json={"grams": grams}, timeout=2.0
    )
    response.raise_for_status()
    return int(response.json()["cents"])


@pytest.fixture
def mocked_requests() -> Iterator[responses.RequestsMock]:
    with responses.RequestsMock(assert_all_requests_are_fired=True) as mock:
        yield mock


def test_weight_in_grams(mocked_requests: responses.RequestsMock) -> None:
    mocked_requests.post(
        "https://shipping.example/quote",
        json={"cents": 700},
        match=[matchers.json_params_matcher({"grams": 500})],
    )
    with requests.Session() as session:
        session.trust_env = False
        assert quote_by_weight(session, 500) == 700
    assert len(mocked_requests.calls) == 1
