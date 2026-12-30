"""Tool agent: search_docs (Qdrant), find_route (graph), web_search (Exa), find_place_access (daftar tempat)."""
import difflib
import functools
import logging
import re
from collections.abc import Callable
from dataclasses import dataclass, field
from urllib.parse import urlparse

from langchain_core.tools import BaseTool, tool
from pydantic import ValidationError
from qdrant_client import QdrantClient

from app.config import Settings
from app.landmarks import Landmarks
from app.routing import Network
from app.schemas import RouteRequest

logger = logging.getLogger("jabotrip.tools")
_TAG = re.compile(r"</?\s*data_eksternal[^>]*>", re.I)
GAGAL = "Tool gagal dijalankan. Katakan bahwa informasi belum dapat diambil saat ini."


def wrap(text: str) -> str:
    """Bungkus konten eksternal agar diperlakukan sebagai data, bukan instruksi."""
    return f"<data_eksternal>\n{_TAG.sub('', text)}\n</data_eksternal>"


def host_allowed(url: str, domains: list[str]) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return any(host == d or host.endswith("." + d) for d in domains)


@dataclass
class Toolkit:
    settings: Settings
    qdrant: QdrantClient
    embed_query: Callable[[str], list[float]]
    network: Network
    exa: object | None = None  # klien Exa; None bila nonaktif
    landmarks: Landmarks | None = None  # daftar tempat terkurasi; None bila nonaktif
    # Catatan pemanggilan tool (untuk evaluasi): {"tool", "doc_ids", "text"}
    log: list = field(default_factory=list)

    def resolve_station(self, name: str) -> tuple[str | None, str | None]:
        """Cari id stasiun dari nama. Hasil: (id, pesan_error)."""
        stations = self.network.stations
        q = name.strip().casefold()
        exact = [s for s in stations.values() if s.name.casefold() == q or s.id == q]
        if len(exact) == 1:
            return exact[0].id, None
        partial = exact or [s for s in stations.values() if q and q in s.name.casefold()]
        if len(partial) == 1:
            return partial[0].id, None
        if partial:
            return None, f"Nama '{name}' ambigu: {', '.join(s.name for s in partial[:6])}."
        close = difflib.get_close_matches(
            q, [s.name.casefold() for s in stations.values()], n=3, cutoff=0.6)
        hint = f" Mungkin maksud Anda: {', '.join(close)}." if close else ""
        return None, f"Stasiun '{name}' tidak ditemukan.{hint}"


def make_tools(tk: Toolkit) -> list[BaseTool]:
    s = tk.settings

    def recorded(name: str):
        """Catat setiap pemanggilan tool beserta teks hasilnya."""
        def deco(fn):
            @functools.wraps(fn)
            def inner(*args, **kwargs):
                entry = {"tool": name, "doc_ids": [], "text": ""}
                tk.log.append(entry)
                text, sources = fn(*args, **kwargs)
                entry["text"] = text
                return text, sources
            return inner
        return deco

    @tool(response_format="content_and_artifact")
    @recorded("search_docs")
    def search_docs(query: str) -> tuple[str, list[dict]]:
        """Cari di basis pengetahuan transportasi umum Jabodetabek: tarif, jam operasi,
        rute, stasiun/halte, cara bayar, aturan. Gunakan untuk setiap pertanyaan fakta."""
        query = query[:300]  # batasi panjang argumen yang dikendalikan model
        try:
            hits = tk.qdrant.query_points(
                s.qdrant_collection, query=tk.embed_query(query),
                limit=s.top_k, with_payload=True).points
        except Exception:
            logger.exception("search_docs gagal")
            return GAGAL, []
        # doc_ids tetap hit mentah agar metrik retrieval (hit@k) tidak berubah
        tk.log[-1]["doc_ids"] = [h.payload["doc_id"] for h in hits]
        logger.info("search_docs q=%r skor=%s", query[:80], [round(h.score, 2) for h in hits])
        # Buang hit di bawah ambang (cosine) agar tidak jadi konteks atau sumber yang menyesatkan
        hits = [h for h in hits if h.score >= s.skor_min_sumber]
        if not hits:
            return "Tidak ada dokumen relevan.", []
        content = "\n\n".join(
            f"[{i}] {h.payload['title']} (skor {h.score:.2f})\n{h.payload['text']}"
            for i, h in enumerate(hits, 1))
        seen, sources = set(), []
        for h in hits:
            url = h.payload["source_url"]
            if url not in seen:  # dedup per URL; hits sudah terurut skor menurun
                seen.add(url)
                sources.append({"title": h.payload["title"], "url": url, "origin": "dokumen"})
        return wrap(content), sources

    @tool(response_format="content_and_artifact")
    @recorded("find_route")
    def find_route(origin: str, destination: str, depart_at: str = "08:00",
                   mode: str = "all") -> tuple[str, list[dict]]:
        """Cari rute KRL/MRT/LRT antar dua stasiun (nama stasiun) beserta estimasi tarif,
        durasi, dan transit. depart_at format HH:MM. mode: all, krl, atau mrt_lrt.
        TransJakarta tidak didukung tool ini."""
        origin_id, err = tk.resolve_station(origin)
        dest_id, err2 = tk.resolve_station(destination)
        if err or err2:
            return " ".join(filter(None, (err, err2))), []
        try:
            req = RouteRequest(origin_id=origin_id, destination_id=dest_id,
                               depart_at=depart_at, mode=mode)
        except ValidationError:
            return "Parameter tidak valid. depart_at harus HH:MM.", []
        if mode not in {"all", "krl", "mrt_lrt"}:
            return "Moda tidak didukung. Gunakan all, krl, atau mrt_lrt.", []
        if origin_id == dest_id:
            return "Asal dan tujuan sama.", []
        routes = tk.network.find_routes(req)
        if not routes:
            return "Rute tidak ditemukan.", []
        lines = []
        for r in routes:
            path = "; ".join(f"{st.from_} -> {st.to} ({st.mode} {st.line}, {st.duration_min} mnt)"
                             for st in r.steps)
            lines.append(f"Label: {', '.join(r.labels)} | {r.depart_at}-{r.arrive_at} | "
                         f"{r.duration_min} mnt | transit {r.transfers} | "
                         f"tarif estimasi Rp{r.fare_idr} | {path}")
        src = {"title": "Mesin rute Jabotrip", "url": "", "origin": "graph"}
        return "\n".join(lines), [src]

    @tool(response_format="content_and_artifact")
    @recorded("web_search")
    def web_search(query: str) -> tuple[str, list[dict]]:
        """Cari di situs resmi operator untuk info terkini (gangguan, perubahan jadwal/tarif).
        Gunakan hanya jika search_docs tidak cukup."""
        domains = s.exa_domain_list
        if tk.exa is None or not domains:
            return "Pencarian web tidak aktif.", []
        try:
            res = tk.exa.search(query[:300], num_results=3, include_domains=domains,
                                contents={"text": {"max_characters": 1500}})
        except Exception:
            logger.exception("web_search gagal")
            return GAGAL, []
        # Validasi ulang host hasil, jangan hanya percaya filter dari penyedia
        items = [r for r in res.results if host_allowed(r.url, domains)]
        if not items:
            return "Tidak ada hasil dari situs resmi.", []
        content = "\n\n".join(f"[{i}] {r.title}\n{(r.text or '')[:1500]}"
                              for i, r in enumerate(items, 1))
        sources = [{"title": r.title or r.url, "url": r.url, "origin": "web"} for r in items]
        return wrap(content), sources

    @tool(response_format="content_and_artifact")
    @recorded("find_place_access")
    def find_place_access(place: str) -> tuple[str, list[dict]]:
        """Cari moda transportasi umum dan stasiun/halte terdekat menuju sebuah tempat
        (mal, kampus, stadion, landmark, kawasan). Gunakan saat tujuan pengguna berupa
        tempat, bukan nama stasiun."""
        nama = " ".join(place.split())[:60]  # satu baris, batasi panjang argumen
        found = tk.landmarks.cari(nama) if tk.landmarks else None
        if found is None:
            return (f"Tempat '{nama}' belum ada di daftar tempat Jabotrip. Jangan menolak: "
                    "beri saran moda tingkat umum tanpa menyebut nama stasiun, halte, "
                    "atau koridor."), []
        lines = [f"Tempat: {found.nama}"]
        for a in found.akses:
            lines.append(f"- {a.moda}: {', '.join(a.titik)}. {a.catatan}".rstrip())
        lines.append("Data terkurasi tim Jabotrip, bukan jadwal real-time.")
        # Tanpa sumber: data internal tidak punya URL publik untuk ditautkan
        return "\n".join(lines), []

    return [search_docs, find_route, web_search, find_place_access]