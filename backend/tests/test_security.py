"""Test rate limit, Origin, dan batas ukuran pesan."""
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app import main
from app.security import RateLimiter, client_ip, origin_allowed

client = TestClient(main.app)
MSG = {"type": "message", "session_id": str(uuid4()), "content": "halo"}


def test_limiter_jendela_geser():
    now = [0.0]
    limiter = RateLimiter(2, 10, clock=lambda: now[0])
    assert limiter.allow("a") and limiter.allow("a") and not limiter.allow("a")
    assert limiter.allow("b")  # kunci berbeda tidak terpengaruh
    now[0] = 10.0
    assert limiter.allow("a")


def test_client_ip():
    h = {"x-forwarded-for": "1.1.1.1, 2.2.2.2", "cf-connecting-ip": "9.9.9.9"}
    assert client_ip(h, "10.0.0.1", False) == "10.0.0.1"   # header dipalsukan, diabaikan
    assert client_ip(h, "10.0.0.1", True) == "9.9.9.9"
    assert client_ip({"x-forwarded-for": "1.1.1.1, 2.2.2.2"}, None, True) == "1.1.1.1"


@pytest.mark.parametrize("headers,ok", [
    ({}, True),
    ({"origin": "http://localhost:5173"}, True),
    ({"origin": "https://abc.trycloudflare.com", "host": "abc.trycloudflare.com"}, True),
    ({"origin": "https://evil.com", "host": "abc.trycloudflare.com"}, False),
    ({"origin": "https://evil.com"}, False),
])
def test_origin(headers, ok):
    assert origin_allowed(headers, "http://localhost:5173") is ok


def test_ws_origin_asing_ditolak():
    with pytest.raises(WebSocketDisconnect), client.websocket_connect(
            "/ws/chat", headers={"origin": "https://evil.com"}):
        pass


def test_ws_frame_terlalu_besar():
    with client.websocket_connect("/ws/chat") as ws:
        ws.send_text("x" * 5000)
        assert ws.receive_json()["code"] == "INPUT_INVALID"


def test_ws_rate_limit(monkeypatch):
    async def fake(session_id, content):
        yield {"type": "done"}

    monkeypatch.setattr(main, "run_chat", fake)
    monkeypatch.setattr(main, "chat_limiter", RateLimiter(2, 60))
    with client.websocket_connect("/ws/chat") as ws:
        codes = []
        for _ in range(3):
            ws.send_json(MSG)
            codes.append(ws.receive_json()["type"])
            if codes[-1] == "done":
                continue
        assert codes == ["done", "done", "error"]


def test_ws_batas_global(monkeypatch):
    async def fake(session_id, content):
        yield {"type": "done"}

    monkeypatch.setattr(main, "run_chat", fake)
    monkeypatch.setattr(main, "global_limiter", RateLimiter(1, 3600))
    with client.websocket_connect("/ws/chat") as ws:
        ws.send_json(MSG)
        assert ws.receive_json()["type"] == "done"
        ws.send_json(MSG)
        assert ws.receive_json()["code"] == "RATE_LIMITED"


def test_rest_rate_limit(monkeypatch):
    monkeypatch.setattr(main, "routes_limiter", RateLimiter(1, 60))
    body = {"origin_id": "mock-a", "destination_id": "mock-b", "depart_at": "08:00"}
    assert client.post("/api/routes", json=body).status_code == 200
    res = client.post("/api/routes", json=body)
    assert (res.status_code, res.json()["error"]["code"]) == (429, "RATE_LIMITED")
