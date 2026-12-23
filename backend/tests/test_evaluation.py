"""Test harness evaluasi (model dan penilai palsu, MLflow di folder sementara)."""
import asyncio
import importlib.util
import json
from pathlib import Path

import pytest
from langchain_core.messages import AIMessage
from qdrant_client import QdrantClient

pytest.importorskip("mlflow")
import mlflow  # noqa: E402

from app.config import Settings  # noqa: E402
from app.ingest import load_points, sync  # noqa: E402
from tests.test_m2 import DOC, Skrip  # noqa: E402

EVAL = Path(__file__).resolve().parents[2] / "evaluation"
spec = importlib.util.spec_from_file_location("evaluate", EVAL / "evaluate.py")
ev = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ev)


def item(i, kategori, **extra):
    base = {"id": i, "kategori": kategori, "pertanyaan": "q", "jawaban_acuan": "a",
            "tool_diharapkan": "tidak_ada", "dokumen_sumber": [], "kunci_fakta": []}
    return base | extra


def test_split_terstratifikasi_dan_deterministik():
    items = [item(f"A{i}", "a") for i in range(10)] + [item("B1", "b"), item("C1", "c"), item("C2", "c")]
    tuning, held = ev.split(items)
    assert (tuning, held) == ev.split(items)
    assert len(held) == 3 + 1 and {r["id"] for r in tuning}.isdisjoint(r["id"] for r in held)
    assert any(r["kategori"] == "c" for r in held) and all(r["kategori"] != "b" for r in held)


def test_metrik_dasar():
    assert ev.fact_recall("Tarif Rp 3.000 per 25 km", ["rp3.000", "25"]) == 1.0
    assert ev.fact_recall("tidak tahu", ["3.000"]) == 0.0 and ev.fact_recall("x", []) is None
    assert ev.tool_ok("tidak_ada", set()) and not ev.tool_ok("tidak_ada", {"search_docs"})
    assert ev.tool_ok("search_docs", {"search_docs", "web_search"})
    assert ev.recall_at_k(["a", "b"], ["a"]) == 0.5 and ev.recall_at_k(["graph"], []) is None
    assert ev.p95([1, 2, 3, 4, 100]) == 100 and ev.p95([]) is None


def test_skor_membuang_komponen_kosong():
    penuh = {"benar": 1.0, "fact_recall": 1.0, "tool_accuracy": 1.0, "recall_at_k": 1.0}
    assert ev.score(penuh) == pytest.approx(1.0)
    assert ev.score(penuh | {"fact_recall": None, "recall_at_k": None, "benar": 0.0}) == pytest.approx(
        (0.4 * 0 + 0.2 * 1) / 0.6)


def test_pencarian_koordinat_delapan_run_dan_gabungan():
    def fake_metrics(cfg):
        bonus = (cfg["prompt_version"] == "v3") * 0.2 + (cfg["top_k"] == 3) * 0.1 - (cfg["chunk_size"] == 1200) * 0.1
        return {"benar": 0.5 + bonus, "fact_recall": None, "tool_accuracy": None,
                "recall_at_k": None, "latency_p95_s": 1.0}

    async def evaluate_cfg(cfg):
        return fake_metrics(cfg)

    results = asyncio.run(ev.search(evaluate_cfg))
    assert len(results) == 8
    best, _ = ev.pick_best(results)
    assert best == {"prompt_version": "v3", "top_k": 3, "chunk_size": 800}
    assert len(asyncio.run(ev.search(evaluate_cfg, grid=True))) == 27


class EnvPalsu:
    def __init__(self, tmp_path, model):
        self.settings = Settings(embedding_dim=4, exa_domains="", best_config_path="")
        self.model, self.tmp = model, tmp_path

    def embed_query(self, text):
        return [1.0, 0, 0, 0]

    def index(self, chunk_size):
        folder = self.tmp / f"docs{chunk_size}"
        folder.mkdir(exist_ok=True)
        (folder / "d1.md").write_text(DOC, encoding="utf-8")
        client = QdrantClient(":memory:")
        sync(client, lambda texts: [[1.0, 0, 0, 0] for _ in texts], load_points(folder, "x", chunk_size),
             self.settings)
        return client

    async def judge(self, item, answer, context):
        return ev.Penilaian(benar="1000" in answer or item["kategori"] == "sapaan",
                            didukung=True, alasan="ok")


def test_run_config_menghitung_semua_metrik(tmp_path):
    panggil = AIMessage("", tool_calls=[{"name": "search_docs", "args": {"query": "tarif"}, "id": "1"}])
    model = Skrip(replies=[AIMessage("Halo!"), panggil, AIMessage("Tarifnya 1000.")])
    items = [item("S1", "sapaan"),
             item("F1", "fakta_dokumen", tool_diharapkan="search_docs", dokumen_sumber=["d1"],
                  kunci_fakta=["1000"])]
    metrics, rows = asyncio.run(ev.run_config(EnvPalsu(tmp_path, model), ev.BASELINE, items, pause=0))
    assert (metrics["tool_accuracy"], metrics["recall_at_k"], metrics["fact_recall"]) == (1.0, 1.0, 1.0)
    assert metrics["benar"] == 1.0 and metrics["n"] == 2 and rows[1]["tools"] == ["search_docs"]


def test_log_dan_registrasi_mlflow(tmp_path):
    mlflow.set_tracking_uri(f"sqlite:///{(tmp_path / 'm.db').as_posix()}")
    exp = mlflow.create_experiment("uji", artifact_location=(tmp_path / "art").as_uri())
    mlflow.set_experiment(experiment_id=exp)
    metrics = {"benar": 0.8, "fact_recall": None, "latency_p95_s": 2.0, "n": 3}
    with mlflow.start_run():
        ev.log_run("tuning", ev.BASELINE, metrics, [{"id": "x"}], {"llm_model": "m"}, {"split": "tuning"})
    best = tmp_path / "best_config.json"
    best.write_text(json.dumps({**ev.BASELINE, "dibuat": "uji"}), encoding="utf-8")
    with mlflow.start_run():
        info = ev.register_best(best)
    client = mlflow.MlflowClient()
    assert int(client.get_model_version_by_alias(ev.REGISTERED, "champion").version) == info["version"]
    runs = mlflow.search_runs(experiment_ids=[exp])
    assert {"params.top_k", "metrics.benar", "metrics.skor"} <= set(runs.columns)
