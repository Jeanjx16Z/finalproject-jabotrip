"""Mesin rute: Dijkstra di atas graph stasiun dengan state (stasiun, jalur)."""
import heapq
import json
import logging
import math
from collections import defaultdict
from datetime import datetime, timedelta
from functools import lru_cache
from itertools import count, groupby
from pathlib import Path
from typing import NamedTuple

from app.config import get_settings
from app.schemas import Route, RouteRequest, Station, Step

logger = logging.getLogger("jabotrip")
TRANSFER_WAIT_MIN = 5  # Estimasi waktu tunggu saat ganti jalur
MODE_FILTER = {"krl": {"krl"}, "mrt_lrt": {"mrt", "lrt"}}


class Edge(NamedTuple):
    src: str
    dst: str
    line: str
    mode: str
    duration_min: int
    distance_km: float


# Biaya leksikografis per kriteria: (menit, ganti jalur, jarak) -> urutan prioritas
CRITERIA = (
    lambda m, c, km: (m, c, km),
    lambda m, c, km: (c, m, km),
    lambda m, c, km: (km, m, c),
)


class Network:
    def __init__(self, directory: Path) -> None:
        def load(name: str) -> list[dict]:
            return json.loads((directory / name).read_text(encoding="utf-8"))

        self.stations = {s["id"]: Station.model_validate(s) for s in load("stations.json")}
        self.fares = {f["mode"]: f for f in load("fares.json")}
        self.adj: dict[str, list[Edge]] = defaultdict(list)
        for e in load("edges.json"):
            a, b = e["from"], e["to"]
            if a not in self.stations or b not in self.stations:
                raise ValueError(f"Edge merujuk stasiun tak dikenal: {a} -> {b}")
            if e["duration_min"] < 0 or e.get("distance_km", 0) < 0:
                raise ValueError(f"Bobot edge negatif: {a} -> {b}")
            if e["mode"] != "transfer" and e["mode"] not in self.fares:
                raise ValueError(f"Tarif moda {e['mode']} belum ada")
            args = (e["line"], e["mode"], e["duration_min"], e.get("distance_km", 0))
            self.adj[a].append(Edge(a, b, *args))
            if not e.get("oneway"):
                self.adj[b].append(Edge(b, a, *args))

    def _search(self, origin: str, dest: str, allowed: set[str] | None, key) -> list[Edge] | None:
        tie = count()
        start = (origin, None)
        best = {start: (0, 0, 0)}
        queue = [((0, 0, 0), next(tie), (0, 0, 0), start, [])]
        while queue:
            prio, _, (mins, changes, km), state, path = heapq.heappop(queue)
            station, line = state
            if station == dest:
                return path
            if prio > best[state]:
                continue
            for e in self.adj.get(station, ()):
                walk = e.mode == "transfer"
                if not walk and allowed and e.mode not in allowed:
                    continue
                changed = not walk and line is not None and e.line != line
                raw = (mins + e.duration_min + changed * TRANSFER_WAIT_MIN,
                       changes + changed, km + e.distance_km)
                nxt = (e.dst, line if walk else e.line)
                cost = key(*raw)
                if nxt not in best or cost < best[nxt]:
                    best[nxt] = cost
                    heapq.heappush(queue, (cost, next(tie), raw, nxt, [*path, e]))
        return None

    def _fare(self, path: list[Edge]) -> int:
        """Tarif dihitung per segmen berurutan dengan moda yang sama."""
        total = 0
        for mode, group in groupby(path, key=lambda e: e.mode):
            if mode == "transfer":
                continue
            seg = list(group)
            rule, p = self.fares[mode]["rule"], self.fares[mode]["params"]
            if rule == "flat":
                total += p["price"]
            elif rule == "distance_step":
                extra = max(0, sum(e.distance_km for e in seg) - p["base_km"])
                price = p["base_price"] + math.ceil(round(extra / p["step_km"], 6)) * p["step_price"]
                total += min(price, p.get("max_price", price))
            elif rule == "matrix":
                a, b = seg[0].src, seg[-1].dst
                total += p["prices"].get(f"{a}|{b}") or p["prices"][f"{b}|{a}"]
            else:
                raise ValueError(f"Aturan tarif tidak dikenal: {rule}")
        return total

    def _build(self, path: list[Edge], depart_at: str) -> Route:
        rides = [e for e in path if e.mode != "transfer"]
        changes = sum(a.line != b.line for a, b in zip(rides, rides[1:]))
        duration = sum(e.duration_min for e in path) + changes * TRANSFER_WAIT_MIN
        arrive = datetime.strptime(depart_at, "%H:%M") + timedelta(minutes=duration)
        steps = [
            Step(from_=self.stations[e.src].name, to=self.stations[e.dst].name,
                 mode=e.mode, line=e.line, duration_min=e.duration_min)
            for e in path
        ]
        return Route(labels=[], modes=list(dict.fromkeys(e.mode for e in rides)),
                     depart_at=depart_at, arrive_at=arrive.strftime("%H:%M"),
                     duration_min=duration, transfers=changes,
                     fare_idr=self._fare(path), steps=steps)

    def find_routes(self, req: RouteRequest) -> list[Route]:
        """Kandidat dari tiga kriteria, lalu diberi label.

        "termurah" adalah yang termurah di antara kandidat (heuristik), karena
        tarif bertingkat tidak aditif per edge.
        """
        paths = {}
        for key in CRITERIA:
            path = self._search(req.origin_id, req.destination_id, MODE_FILTER.get(req.mode), key)
            if path:
                paths[tuple(path)] = path
        routes = [self._build(p, req.depart_at) for p in paths.values()]
        if not routes:
            return []
        for label, attr in (("tercepat", "duration_min"), ("termurah", "fare_idr"),
                            ("transit_minimum", "transfers")):
            min(routes, key=lambda r: (getattr(r, attr), r.duration_min)).labels.append(label)
        return [r for r in routes if r.labels]


@lru_cache
def get_network() -> Network:
    directory = Path(get_settings().data_dir)
    if not (directory / "stations.json").exists():
        logger.warning("Data rute belum ada di %s, memakai data contoh FIKTIF", directory)
        directory = Path(__file__).parent / "sample_data"
    return Network(directory)
