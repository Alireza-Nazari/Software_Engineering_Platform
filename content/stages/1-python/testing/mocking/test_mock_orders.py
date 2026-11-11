import pytest
from pytest_mock import MockerFixture

import mock_orders


def test_sends_receipt(mocker: MockerFixture) -> None:
    send = mocker.patch("mock_orders.send_receipt", autospec=True)
    send.return_value = None
    assert mock_orders.place_order("A7", "ada@example.test") == "accepted"
    send.assert_called_once_with("ada@example.test", "Receipt for A7")


def test_handles_timeout(mocker: MockerFixture) -> None:
    send = mocker.patch("mock_orders.send_receipt", autospec=True)
    send.side_effect = TimeoutError("busy")
    result = mock_orders.place_order("A7", "ada@example.test")
    assert result == "notification delayed"
    send.assert_called_once_with("ada@example.test", "Receipt for A7")


def test_invalid_order_does_not_send(mocker: MockerFixture) -> None:
    send = mocker.patch("mock_orders.send_receipt", autospec=True)
    with pytest.raises(ValueError, match="order_id is required"):
        mock_orders.place_order("", "ada@example.test")
    send.assert_not_called()


def test_other_errors_propagate(mocker: MockerFixture) -> None:
    send = mocker.patch("mock_orders.send_receipt", autospec=True)
    send.side_effect = PermissionError("denied")
    with pytest.raises(PermissionError, match="denied"):
        mock_orders.place_order("A7", "ada@example.test")
    send.assert_called_once_with("ada@example.test", "Receipt for A7")


def test_observes_real_formatter(mocker: MockerFixture) -> None:
    mocker.patch("mock_orders.send_receipt", autospec=True, return_value=None)
    spy = mocker.spy(mock_orders, "receipt_text")
    assert mock_orders.place_order("B2", "lin@example.test") == "accepted"
    spy.assert_called_once_with("B2")
    assert spy.spy_return == "Receipt for B2"
