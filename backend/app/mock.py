"""Data tiruan M0. Sengaja fiktif; diganti mesin rute (M1) dan agent (M2)."""
import asyncio
from collections.abc import AsyncIterator
from datetime import datetime, timedelta

from app.schemas import Route, RouteRequest, Station, Step

STATIONS = [
    Station(id="mock-a", name="Stasiun Contoh A", mode="krl", lines=["Jalur Contoh"]),
    Station(id="mock-b", name="Stasiun Contoh B", mode="krl", lines=["Jalur Contoh"]),
]
_DURATION = 10


def find_routes(req: RouteRequest) -> list[Route]:
    start, end = (s for i in (req.origin_id, req.destination_id) for s in STATIONS if s.id == i)
    arrive = datetime.strptime(req.depart_at, "%H:%M") + timedelta(minutes=_DURATION)
    step = Step(from_=start.name, to=end.name, mode="krl", line="Jalur Contoh",
                duration_min=_DURATION)
    return [Route(
        labels=["tercepat", "termurah", "transit_minimum"], modes=["krl"],
        depart_at=req.depart_at, arrive_at=arrive.strftime("%H:%M"),
        duration_min=_DURATION, transfers=0, fare_idr=1000, steps=[step],
    )]


async def chat(content: str) -> AsyncIterator[dict]:
    """Hasilkan event chat. Ketik /error untuk menguji tampilan error."""
    if content == "/error":
        yield {"type": "error", "code": "LLM_NOT_CONFIGURED", "message": "API key belum diisi."}
        return
    yield {"type": "status", "stage": "thinking"}
    for token in ("Ini ", "jawaban ", "tiruan."):
        await asyncio.sleep(0.05)
        yield {"type": "token", "content": token}
    yield {"type": "sources", "sources": [{
        "title": "Sumber contoh", "url": "https://example.com",
        "snippet": "Cuplikan tiruan.", "origin": "dokumen"}]}
    yield {"type": "done"}
