"""Rate limiter, deteksi IP klien, dan pengecekan Origin."""
import time
from collections import defaultdict, deque
from collections.abc import Callable, Mapping
from urllib.parse import urlparse


class RateLimiter:
    """Sliding window in-memory. Cukup untuk satu proses; tidak dibagi antar replika."""

    def __init__(self, limit: int, window_s: float, clock: Callable[[], float] = time.monotonic):
        self.limit, self.window, self.clock = limit, window_s, clock
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, key: str) -> bool:
        now = self.clock()
        hits = self._hits[key]
        while hits and now - hits[0] >= self.window:
            hits.popleft()
        if len(self._hits) > 10_000:  # cegah pertumbuhan memori dari banyak IP
            self._purge(now)
        if len(hits) >= self.limit:
            return False
        hits.append(now)
        return True

    def _purge(self, now: float) -> None:
        for key in [k for k, h in self._hits.items() if not h or now - h[-1] >= self.window]:
            del self._hits[key]

    def reset(self) -> None:
        self._hits.clear()


def client_ip(headers: Mapping[str, str], peer: str | None, trust_proxy: bool) -> str:
    """IP klien. Header proxy hanya dipercaya bila backend tidak terbuka langsung ke publik."""
    if trust_proxy:
        forwarded = headers.get("x-forwarded-for", "").split(",")[0].strip()
        ip = headers.get("cf-connecting-ip") or forwarded
        if ip:
            return ip
    return peer or "unknown"


def origin_allowed(headers: Mapping[str, str], allowed_origins: str) -> bool:
    """Tolak WebSocket lintas situs dari browser. Klien tanpa Origin (CLI) diizinkan."""
    origin = headers.get("origin")
    if not origin:
        return True
    allowed = {o.strip().lower() for o in allowed_origins.split(",") if o.strip()}
    if origin.lower() in allowed:
        return True
    same_hosts = {headers.get("host", "").lower(), headers.get("x-forwarded-host", "").lower()}
    return urlparse(origin).netloc.lower() in same_hosts - {""}
