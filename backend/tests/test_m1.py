"""Test ingestion (Qdrant in-memory) dan mesin rute."""
import json

from qdrant_client import QdrantClient

from app.config import Settings
from app.ingest import chunk, load_points, sync
from app.routing import Network
from app.schemas import RouteRequest

DOC = """---
doc_id: uji
title: Dokumen Uji
mode: krl
source_url: https://example.com
retrieved_at: 2026-12-21
---
## Satu
Isi pertama.
## Dua
Isi kedua.
"""


def test_chunk_panjang():
    parts = chunk("kata " * 500, size=200, overlap=20)
    assert len(parts) > 1 and all(len(p) <= 200 for p in parts)


def test_sync_idempoten_dan_hapus_usang(tmp_path):
    client, cfg = QdrantClient(":memory:"), Settings(embedding_dim=4)
    embed = lambda texts: [[1.0, 0.0, 0.0, 0.0] for _ in texts]
    doc = tmp_path / "uji.md"
    doc.write_text(DOC, encoding="utf-8")
    assert sync(client, embed, load_points(tmp_path, "x"), cfg) == (2, 0)
    assert sync(client, embed, load_points(tmp_path, "x"), cfg) == (0, 0)
    doc.write_text(DOC.replace("Isi kedua.", "Isi baru."), encoding="utf-8")
    assert sync(client, embed, load_points(tmp_path, "x"), cfg) == (1, 1)


def test_tercepat_vs_transit_minimum(tmp_path):
    def edge(a, b, line, minutes, km):
        return {"from": a, "to": b, "line": line, "mode": "krl",
                "duration_min": minutes, "distance_km": km}

    data = {
        "stations": [{"id": i, "name": i, "mode": "krl", "lines": []} for i in "abc"],
        "edges": [edge("a", "c", "lambat", 60, 30), edge("a", "b", "x", 5, 2),
                  edge("b", "c", "y", 5, 2)],
        "fares": [{"mode": "krl", "rule": "distance_step", "params": {
            "base_price": 100, "base_km": 25, "step_km": 10, "step_price": 10}}],
    }
    for name, value in data.items():
        (tmp_path / f"{name}.json").write_text(json.dumps(value))
    req = RouteRequest(origin_id="a", destination_id="c", depart_at="08:00")
    routes = {tuple(r.labels): r for r in Network(tmp_path).find_routes(req)}
    fast = routes[("tercepat", "termurah")]
    direct = routes[("transit_minimum",)]
    assert (fast.duration_min, fast.transfers, fast.fare_idr) == (15, 1, 100)
    assert (direct.duration_min, direct.transfers, direct.fare_idr) == (60, 0, 110)
