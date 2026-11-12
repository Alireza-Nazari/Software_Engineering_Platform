from fastapi.testclient import TestClient

import notification_app


def test_lifespan_closes_client() -> None:
    notification_app.events.clear()
    with TestClient(notification_app.app) as client:
        assert client.post("/notices/7").status_code == 202
        assert client.post("/notices/8").status_code == 202
        assert not notification_app.app.state.outbound.is_closed
    assert notification_app.app.state.outbound.is_closed
    assert notification_app.events == [
        "startup",
        "gateway:/notices/7",
        "delivered:7",
        "gateway:/notices/8",
        "delivered:8",
        "shutdown",
    ]
