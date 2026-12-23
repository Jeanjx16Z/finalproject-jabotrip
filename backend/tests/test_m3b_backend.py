"""Test konfigurasi terbaik, versi prompt, dan pencatatan tool."""
import json

import pytest

from app.agent import SYSTEM_PROMPT
from app.best_config import load_best_config
from app.config import Settings
from app.prompts import KEAMANAN, PROMPTS, get_prompt
from tests.test_m2 import toolkit, tools_of


def tulis(tmp_path, data):
    path = tmp_path / "best_config.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    return str(path)


def test_config_valid_dan_tidak_valid(tmp_path):
    ok = tulis(tmp_path, {"prompt_version": "v3", "top_k": 8, "chunk_size": 400})
    assert load_best_config(ok) == {"prompt_version": "v3", "top_k": 8, "chunk_size": 400}
    buruk = tulis(tmp_path, {"prompt_version": "v9", "top_k": 99, "chunk_size": True})
    assert load_best_config(buruk) == {}
    assert load_best_config(str(tmp_path / "tidak-ada.json")) == {}
    assert load_best_config("") == {}


def test_settings_memakai_config_kecuali_env_menimpa(tmp_path):
    path = tulis(tmp_path, {"prompt_version": "v3", "top_k": 8, "chunk_size": 400})
    s = Settings(best_config_path=path)
    assert (s.prompt_version, s.top_k, s.chunk_size) == ("v3", 8, 400)
    assert Settings(best_config_path=path, top_k=3).top_k == 3  # nilai eksplisit menang


def test_prompt_versi():
    assert SYSTEM_PROMPT == PROMPTS["v2"]
    assert all(KEAMANAN in p for p in PROMPTS.values())  # keamanan ada di semua versi
    assert len({*PROMPTS.values()}) == 3
    with pytest.raises(ValueError):
        get_prompt("v9")


def test_tool_mencatat_pemanggilan(tmp_path):
    tk = toolkit(tmp_path)
    tools_of(tk)["search_docs"].func("tarif")
    tools_of(tk)["find_route"].func("Stasiun Contoh A", "Stasiun Contoh B")
    assert [e["tool"] for e in tk.log] == ["search_docs", "find_route"]
    assert tk.log[0]["doc_ids"] == ["d1"] and "tarif" in tk.log[0]["text"].lower()
    assert "Rp1000" in tk.log[1]["text"]
