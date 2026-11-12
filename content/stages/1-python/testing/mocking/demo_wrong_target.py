from pytest_mock import MockerFixture

import mock_delivery
import mock_orders


def test_wrong_target(mocker: MockerFixture) -> None:
    send = mocker.patch("mock_delivery.send_receipt", autospec=True)
    mock_orders.place_order("A7", "ada@example.test")
    print(mock_delivery.OUTBOX)
    assert send.call_count == 1
