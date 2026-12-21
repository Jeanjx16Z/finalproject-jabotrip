"""Contract test REST dan WebSocket."""
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
BASE = {"origin_id": "mock-a", "destination_id": "mock-b", "depart_at": "23:55"}


def test_health_dan_stations():
    assert client.get("/api/health").json()["status"] == "ok"
    assert len(client.get("/api/stations", params={"q": "contoh a"}).json()) == 1


def test_rute_melewati_tengah_malam():
    route = client.post("/api/routes", json=BASE).json()["routes"][0]
    assert route["arrive_at"] == "00:05"
    assert "from" in route["steps"][0]


@pytest.mark.parametrize("patch,status,code", [
    ({"mode": "transjakarta"}, 422, "MODE_NOT_SUPPORTED"),
    ({"origin_id": "x"}, 404, "STATION_NOT_FOUND"),
    ({"destination_id": "mock-a"}, 422, "INPUT_INVALID"),
    ({"mode": "mrt_lrt"}, 404, "NO_ROUTE"),
    ({"depart_at": "25:00"}, 422, "INPUT_INVALID"),
])
def test_error_rute(patch, status, code):
    res = client.post("/api/routes", json=BASE | patch)
    assert (res.status_code, res.json()["error"]["code"]) == (status, code)


def test_websocket():
    with client.websocket_connect("/ws/chat") as ws:
        ws.send_text("bukan json")
        assert ws.receive_json()["code"] == "INPUT_INVALID"
        ws.send_json({"type": "message", "session_id": str(uuid4()), "content": "halo"})
        events = [ws.receive_json()]
        while events[-1]["type"] != "done":
            events.append(ws.receive_json())
    assert [e["type"] for e in events] == ["status", "token", "token", "token", "sources", "done"]
