"""Daftar tempat terkurasi: nama tempat -> moda dan stasiun/halte terdekat."""
import difflib
import json
import logging
import re
from dataclasses import dataclass
from pathlib import Path

logger = logging.getLogger("jabotrip.landmarks")
AMBANG_MIRIP = 0.8        # kemiripan minimum untuk toleransi typo
MIN_PANJANG_PARSIAL = 4   # query lebih pendek dari ini tidak dicocokkan secara parsial


@dataclass(frozen=True)
class Akses:
    moda: str
    titik: tuple[str, ...]
    catatan: str = ""


@dataclass(frozen=True)
class Landmark:
    id: str
    nama: str
    akses: tuple[Akses, ...]


def _norm(teks: str) -> str:
    return " ".join(teks.casefold().split())


class Landmarks:
    """Pencarian tempat. Indeks alias dibangun sekali saat startup."""

    def __init__(self, entries: list[tuple[Landmark, list[str]]]) -> None:
        self.items = [lm for lm, _ in entries]
        self._alias: dict[str, Landmark] = {}
        for lm, aliases in entries:
            for nama in (lm.nama, *aliases):
                kunci = _norm(nama)
                if self._alias.get(kunci, lm) is not lm:
                    raise ValueError(f"Alias ganda untuk dua tempat berbeda: '{kunci}'")
                self._alias[kunci] = lm
        # Alias terpanjang lebih dulu agar "kuningan city" menang atas alias yang lebih pendek
        self._pola = [
            (a, re.compile(rf"(?<!\w){re.escape(a)}(?!\w)"))
            for a in sorted(self._alias, key=len, reverse=True)
        ]

    @classmethod
    def load(cls, path: Path) -> "Landmarks":
        """Muat dari JSON. File tidak ada -> daftar kosong (tool memberi saran umum)."""
        if not path.exists():
            logger.warning("Daftar tempat tidak ditemukan: %s", path)
            return cls([])
        entries = []
        for e in json.loads(path.read_text(encoding="utf-8")):
            akses = tuple(
                Akses(a["moda"], tuple(a["titik"]), a.get("catatan", "")) for a in e["akses"])
            entries.append((Landmark(e["id"], e["nama"], akses), e.get("alias", [])))
        return cls(entries)

    def cari(self, teks: str) -> Landmark | None:
        """Cocokkan berurutan: persis, alias di dalam teks, parsial unik, mirip (typo)."""
        q = _norm(teks)
        if not q:
            return None
        if q in self._alias:
            return self._alias[q]
        for alias, pola in self._pola:
            if pola.search(q):
                return self._alias[alias]
        if len(q) >= MIN_PANJANG_PARSIAL:
            kandidat = {lm.id: lm for a, lm in self._alias.items() if q in a}
            if len(kandidat) == 1:  # ambigu (mis. "city") sengaja tidak dicocokkan
                return next(iter(kandidat.values()))
        mirip = difflib.get_close_matches(q, list(self._alias), n=1, cutoff=AMBANG_MIRIP)
        return self._alias[mirip[0]] if mirip else None