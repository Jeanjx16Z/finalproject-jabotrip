"""Entry point FastAPI Jabotrip."""
import logging

from fastapi import Depends, FastAPI, Query, Request, WebSocket, WebSocketDisconnect
from pydantic import ValidationError
from qdrant_client import QdrantClient

from app import routing
from app.agent import run_chat
from app.config import get_settings
from app.errors import AppError, register_error_handlers
from app.security import RateLimiter, client_ip, origin_allowed
from app.schemas import ChatMessage, Health, RouteRequest, RouteResponse, Station

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("jabotrip")

app = FastAPI(title="Jabotrip API", version="1.0.0")
register_error_handlers(app)

_s = get_settings()
chat_limiter = RateLimiter(_s.rate_chat_per_min, 60)
routes_limiter = RateLimiter(_s.rate_routes_per_min, 60)
global_limiter = RateLimiter(_s.rate_global_per_hour, 3600)  # pelindung kuota LLM


def limit_routes(request: Request) -> None:
    peer = request.client.host if request.client else None
    if not routes_limiter.allow(client_ip(request.headers, peer, get_settings().trust_proxy_headers)):
        raise AppError(429, "RATE_LIMITED", "Terlalu banyak permintaan.")


@app.get("/api/health")
def health() -> Health:
    s = get_settings()
    return Health(
        llm_configured=bool(s.google_api_key.get_secret_value()),
        exa_configured=bool(s.exa_api_key.get_secret_value()),
        index_ready=_index_ready(),
    )


def _index_ready() -> bool:
    s = get_settings()
    try:
        client = QdrantClient(url=s.qdrant_url, timeout=5,
                              api_key=s.qdrant_api_key.get_secret_value() or None)
        return client.count(s.qdrant_collection).count > 0
    except Exception:
        # Qdrant mati atau collection belum ada: bukan kegagalan health check
        return False


@app.get("/api/stations")
def stations(q: str = Query("", max_length=64)) -> list[Station]:
    needle = q.casefold()
    return [s for s in routing.get_network().stations.values() if needle in s.name.casefold()]


@app.post("/api/routes", dependencies=[Depends(limit_routes)])
def routes(req: RouteRequest) -> RouteResponse:
    if req.mode not in {"all", "krl", "mrt_lrt"}:
        raise AppError(422, "MODE_NOT_SUPPORTED", "Moda ini belum didukung. Gunakan chatbot.")
    network = routing.get_network()
    if not {req.origin_id, req.destination_id} <= network.stations.keys():
        raise AppError(404, "STATION_NOT_FOUND", "Stasiun tidak ditemukan.")
    if req.origin_id == req.destination_id:
        raise AppError(422, "INPUT_INVALID", "Asal dan tujuan harus berbeda.")
    found = network.find_routes(req)
    if not found:
        raise AppError(404, "NO_ROUTE", "Rute tidak ditemukan.")
    return RouteResponse(routes=found)


@app.websocket("/ws/chat")
async def chat(ws: WebSocket) -> None:
    cfg = get_settings()
    if not origin_allowed(ws.headers, cfg.allowed_origins):
        await ws.close(code=1008)  # ditolak sebelum handshake selesai
        return
    await ws.accept()
    ip = client_ip(ws.headers, ws.client.host if ws.client else None, cfg.trust_proxy_headers)
    try:
        while True:
            frame = await ws.receive()
            if frame["type"] == "websocket.disconnect":
                return
            text = frame.get("text") or ""
            if len(text.encode()) > cfg.max_frame_bytes:
                await ws.send_json({"type": "error", "code": "INPUT_INVALID",
                                    "message": "Pesan terlalu besar."})
                continue
            try:
                # Frame biner tidak punya "text" sehingga ditolak sebagai input invalid
                msg = ChatMessage.model_validate_json(text)
            except ValidationError:
                await ws.send_json({"type": "error", "code": "INPUT_INVALID",
                                    "message": "Pesan tidak valid."})
                continue
            # IP dicek lebih dulu agar satu IP tidak menghabiskan kuota global
            if not (chat_limiter.allow(ip) and global_limiter.allow("global")):
                await ws.send_json({"type": "error", "code": "RATE_LIMITED",
                                    "message": "Terlalu banyak pesan, coba lagi sebentar."})
                continue
            try:
                async for event in run_chat(str(msg.session_id), msg.content):
                    await ws.send_json(event)
            except WebSocketDisconnect:
                raise
            except Exception:
                logger.exception("Gagal memproses chat")
                await ws.send_json({"type": "error", "code": "INTERNAL",
                                    "message": "Terjadi kesalahan internal."})
    except WebSocketDisconnect:
        return
