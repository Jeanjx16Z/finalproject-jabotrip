"""Test revisi chatbot: sumber tanpa snippet, ambang relevansi, daftar tempat, prompt v4."""
import json
from pathlib import Path

import pytest

from app.landmarks import Landmarks
from app.prompts import KEAMANAN, PROMPTS
from tests.test_m2 import toolkit, tools_of

DATA = Path(__file__).resolve().parents[2] / "data"


def test_sumber_tanpa_snippet(tmp_path):
    tk = toolkit(tmp_path)
    _, dokumen = tools_of(tk)["search_docs"].func("tarif")
    _, rute = tools_of(tk)["find_route"].func("Stasiun Contoh A", "Stasiun Contoh B")
    assert dokumen and rute
    assert all("snippet" not in s for s in [*dokumen, *rute])


def test_dokumen_di_bawah_ambang_tidak_jadi_konteks_atau_sumber(tmp_path):
    tk = toolkit(tmp_path)
    tk.embed_query = lambda q: [0.0, 1.0, 0.0, 0.0]  # tegak lurus dengan dokumen -> skor 0
    content, sources = tools_of(tk)["search_docs"].func("monas ke gbk")
    assert "Tidak ada dokumen relevan" in content and sources == []
    assert tk.log[-1]["doc_ids"] == ["d1"]  # metrik retrieval tetap mencatat hit mentah


@pytest.mark.parametrize("teks,potongan_nama", [
    ("Monas", "monas"),
    ("mau ke stadiun gbk", "gbk"),
    ("Gelora Bung Karno", "gbk"),
    ("mall kuningan city", "kuningan city"),
    ("kuningan", "kuningan city"),
    ("kuningn city", "kuningan city"),  # typo
])
def test_landmark_dikenali(teks, potongan_nama):
    found = Landmarks.load(DATA / "landmarks.json").cari(teks)
    assert found is not None and potongan_nama in found.nama.casefold()


def test_landmark_tidak_dikenal_dan_ambigu():
    lm = Landmarks.load(DATA / "landmarks.json")
    assert lm.cari("Narnia") is None
    assert lm.cari("city") is None  # cocok ke lebih dari satu tempat


def test_tool_find_place_access(tmp_path):
    tk = toolkit(tmp_path)
    tk.landmarks = Landmarks.load(DATA / "landmarks.json")
    tool = tools_of(tk)["find_place_access"].func
    text, sources = tool("Kuningan City")
    assert "MRT" in text and "Setiabudi" in text and sources == []
    assert "belum ada" in tool("Narnia")[0]
    assert "belum ada" in tools_of(toolkit(tmp_path))["find_place_access"].func("Monas")[0]


def test_stasiun_di_landmark_ada_di_data_stasiun():
    path = DATA / "stations.json"
    if not path.exists():
        pytest.skip("data/stations.json tidak ada")
    ada = {(s["mode"], s["name"]) for s in json.loads(path.read_text(encoding="utf-8"))}
    for lm in Landmarks.load(DATA / "landmarks.json").items:
        for a in lm.akses:
            if a.moda.lower() in {"krl", "mrt", "lrt"}:  # halte TransJakarta tidak ada di data
                for titik in a.titik:
                    assert (a.moda.lower(), titik) in ada, f"{lm.nama}: {titik} bukan stasiun {a.moda}"


def test_prompt_v4():
    p = PROMPTS["v4"]
    assert KEAMANAN in p and "find_place_access" in p
    assert "DILARANG menjawab hanya dengan" in p
    assert "sarankan kanal resmi operator" not in p  # template penolakan lama hilang