import requests
import responses
from responses import matchers


def quote(session: requests.Session, grams: int) -> int:
    response = session.post(
        "https://shipping.example/quote",
        json={"grams": grams},
        headers={"X-Account": "demo"},
        timeout=2.0,
    )
    response.raise_for_status()
    cents = response.json()["cents"]
    if type(cents) is not int or cents < 0:
        raise ValueError("invalid quote")
    return cents


with responses.RequestsMock(assert_all_requests_are_fired=True) as mock:
    mock.post(
        "https://shipping.example/quote",
        json={"cents": 700},
        status=200,
        match=[
            matchers.json_params_matcher({"grams": 500}),
            matchers.header_matcher({"X-Account": "demo"}),
        ],
    )
    with requests.Session() as session:
        session.trust_env = False
        try:
            quote(session, 5)  # BUG: wrong unit conversion in the caller.
        except requests.exceptions.ConnectionError as exc:
            print("mismatch: sent 5 grams; expected 500")
            print(exc)
        result = quote(session, 500)
    assert result == 700
    assert mock.calls[-1].request.headers["X-Account"] == "demo"
    print("fixed:", result)
