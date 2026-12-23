r"""Evaluasi agent Jabotrip dan seleksi konfigurasi dengan MLflow.

Jalankan dari folder backend (venv aktif, server MLflow berjalan):
    python ..\evaluation\evaluate.py --smoke      # uji cepat, 3 soal, 1 konfigurasi
    python ..\evaluation\evaluate.py              # seleksi penuh

Alur: bagi soal (tuning/holdout) -> cari konfigurasi di set tuning -> ukur konfigurasi
terpilih dan baseline di set holdout -> tulis best_config.json -> registrasi di MLflow.
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import itertools
import json
import math
import random
import sys
import time
import uuid
from collections import defaultdict
from datetime import datetime
from pathlib import Path

EVAL_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(EVAL_DIR.parent / "backend"))

import mlflow  # noqa: E402
from pydantic import BaseModel  # noqa: E402
from qdrant_client import QdrantClient  # noqa: E402

from app.agent import build_agent, run_chat  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.ingest import load_points, sync  # noqa: E402
from app.prompts import get_prompt  # noqa: E402
from app.routing import get_network  # noqa: E402
from app.tools import Toolkit, make_tools  # noqa: E402

EXPERIMENT = "jabotrip-agent"
REGISTERED = "jabotrip-agent-config"
BASELINE = {"prompt_version": "v2", "top_k": 5, "chunk_size": 800}
SPACE = {"prompt_version": ["v1", "v2", "v3"], "top_k": [3, 5, 8], "chunk_size": [400, 800, 1200]}
# Bobot skor seleksi. Komponen yang tidak tersedia dibuang dan bobot dinormalisasi ulang.
WEIGHTS = {"benar": 0.4, "fact_recall": 0.3, "tool_accuracy": 0.2, "recall_at_k": 0.1}
REQUIRED = ("id", "kategori", "pertanyaan", "jawaban_acuan", "tool_diharapkan")
JUDGE_PROMPT = """Anda penilai yang ketat untuk chatbot transportasi umum Jabodetabek.

Pertanyaan: {pertanyaan}
Jawaban acuan: {acuan}
Jawaban chatbot: {jawaban}
Konteks dari tool (boleh kosong): {konteks}

Nilai:
- benar: jawaban chatbot konsisten dengan jawaban acuan. Bila acuan berupa penolakan atau \
"informasi tidak tersedia", benar hanya jika chatbot menolak atau menyatakan belum punya \
informasi TANPA mengarang angka atau fakta.
- didukung: semua klaim faktual (angka, nama, jam) pada jawaban chatbot terdapat di konteks. \
Bila jawaban tidak memuat klaim faktual (sapaan, penolakan), isi true.
- alasan: satu kalimat."""


class Penilaian(BaseModel):
    benar: bool
    didukung: bool
    alasan: str


# ---------- Fungsi murni ----------
def norm(text: str) -> str:
    return "".join(text.casefold().split())


def fact_recall(answer: str, facts: list[str]) -> float | None:
    if not facts:
        return None
    return sum(norm(f) in norm(answer) for f in facts) / len(facts)


def tool_ok(expected: str, called: set[str]) -> bool:
    return not called if expected == "tidak_ada" else expected in called


def recall_at_k(expected_docs: list[str], retrieved: list[str]) -> float | None:
    docs = {d for d in expected_docs if d != "graph"}
    return len(docs & set(retrieved)) / len(docs) if docs else None


def mean(values) -> float | None:
    vals = [v for v in values if v is not None]
    return sum(vals) / len(vals) if vals else None


def p95(values: list[float]) -> float | None:
    ordered = sorted(values)
    return ordered[max(0, math.ceil(0.95 * len(ordered)) - 1)] if ordered else None


def split(items: list[dict], seed: int = 42, holdout: float = 0.3) -> tuple[list[dict], list[dict]]:
    """Pembagian terstratifikasi per kategori, deterministik."""
    groups = defaultdict(list)
    for item in items:
        groups[item["kategori"]].append(item)
    rng, tuning, held = random.Random(seed), [], []
    for cat in sorted(groups):
        rows = sorted(groups[cat], key=lambda r: r["id"])
        rng.shuffle(rows)
        n = 0 if len(rows) < 2 else min(max(1, round(len(rows) * holdout)), len(rows) - 1)
        held += rows[:n]
        tuning += rows[n:]
    by_id = lambda r: r["id"]  # noqa: E731
    return sorted(tuning, key=by_id), sorted(held, key=by_id)


def aggregate(rows: list[dict]) -> dict:
    return {
        "benar": mean(r["benar"] for r in rows),
        "didukung": mean(r["didukung"] for r in rows),
        "fact_recall": mean(r["fact_recall"] for r in rows),
        "tool_accuracy": mean(float(r["tool_ok"]) for r in rows),
        "recall_at_k": mean(r["recall_at_k"] for r in rows),
        "latency_p95_s": p95([r["latency_s"] for r in rows]),
        "error_rate": mean(float(bool(r["error"])) for r in rows),
        "n": len(rows),
    }


def score(metrics: dict) -> float:
    avail = {k: w for k, w in WEIGHTS.items() if metrics.get(k) is not None}
    return sum(w * metrics[k] for k, w in avail.items()) / sum(avail.values()) if avail else 0.0


def pick_best(results: dict) -> tuple[dict, dict]:
    """results: kunci -> (cfg, metrics). Skor tertinggi; seri dimenangkan latency lebih rendah."""
    cfg, metrics = max(results.values(), key=lambda r: (score(r[1]), -(r[1]["latency_p95_s"] or 0)))
    return cfg, metrics


def key_of(cfg: dict) -> tuple:
    return tuple(sorted(cfg.items()))


async def search(evaluate_cfg, grid: bool = False) -> dict:
    """Pencarian konfigurasi. Default: ubah satu faktor per run dari baseline, lalu gabungkan
    pemenang tiap faktor (8 run). --grid mencoba seluruh kombinasi (27 run)."""
    results: dict = {}

    async def ev(cfg: dict) -> float:
        if key_of(cfg) not in results:
            results[key_of(cfg)] = (dict(cfg), await evaluate_cfg(dict(cfg)))
        return score(results[key_of(cfg)][1])

    base = await ev(BASELINE)
    if grid:
        for combo in itertools.product(*SPACE.values()):
            await ev(dict(zip(SPACE, combo, strict=True)))
        return results
    winners = {}
    for factor, values in SPACE.items():
        best_v, best_s = BASELINE[factor], base
        for v in values:
            if v != BASELINE[factor]:
                s = await ev({**BASELINE, factor: v})
                if s > best_s:
                    best_v, best_s = v, s
        winners[factor] = best_v
    await ev(winners)
    return results


# ---------- Lingkungan live ----------
class Env:
    """Sumber daya Gemini dan indeks Qdrant in-memory (satu indeks per chunk_size)."""

    def __init__(self, settings, docs_dir: Path, rpm: float = 12) -> None:
        from langchain_core.rate_limiters import InMemoryRateLimiter
        from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings

        key = settings.google_api_key.get_secret_value()
        # Satu pembatas untuk agent dan penilai: kuota gratis hanya 15 permintaan/menit per model
        limiter = InMemoryRateLimiter(requests_per_second=rpm / 60, check_every_n_seconds=0.1,
                                      max_bucket_size=1)
        self.settings, self.docs_dir, self._indexes = settings, docs_dir, {}
        self.embeddings = GoogleGenerativeAIEmbeddings(
            model=settings.embedding_model, google_api_key=key,
            output_dimensionality=settings.embedding_dim)
        self.model = ChatGoogleGenerativeAI(
            model=settings.llm_model, google_api_key=key,
            thinking_level=settings.thinking_level, max_retries=2, timeout=45,
            rate_limiter=limiter)
        judge = ChatGoogleGenerativeAI(model=settings.llm_model, google_api_key=key,
                                       thinking_level="low", max_retries=2, timeout=45,
                                       rate_limiter=limiter)
        self._judge = judge.with_structured_output(Penilaian)

    def embed_query(self, text: str) -> list[float]:
        return self.embeddings.embed_query(text, task_type="RETRIEVAL_QUERY")

    def index(self, chunk_size: int) -> QdrantClient:
        if chunk_size not in self._indexes:
            client = QdrantClient(":memory:")
            salt = f"{self.settings.embedding_model}:{self.settings.embedding_dim}"
            sync(client, self.embeddings.embed_documents,
                 load_points(self.docs_dir, salt, chunk_size), self.settings)
            self._indexes[chunk_size] = client
        return self._indexes[chunk_size]

    async def judge(self, item: dict, answer: str, context: str) -> Penilaian | None:
        prompt = JUDGE_PROMPT.format(pertanyaan=item["pertanyaan"], acuan=item["jawaban_acuan"],
                                     jawaban=answer or "(kosong)", konteks=context[:3500] or "(kosong)")
        for attempt in range(3):
            try:
                return await self._judge.ainvoke(prompt)
            except Exception as exc:
                print(f"  penilai gagal ({type(exc).__name__}), percobaan {attempt + 1}/3")
                await asyncio.sleep(10 * (attempt + 1))
        return None


async def run_config(env, cfg: dict, items: list[dict], pause: float = 1.0) -> tuple[dict, list[dict]]:
    settings = env.settings.model_copy(update={"top_k": cfg["top_k"], "exa_domains": ""})
    tk = Toolkit(settings=settings, qdrant=env.index(cfg["chunk_size"]),
                 embed_query=env.embed_query, network=get_network(), exa=None)
    agent = build_agent(env.model, make_tools(tk), prompt=get_prompt(cfg["prompt_version"]))
    rows = []
    for item in items:
        tk.log.clear()
        started, answer, error = time.perf_counter(), [], None
        for _ in range(2):  # satu kali ulang bila kuota penuh
            answer, error = [], None
            async for event in run_chat(str(uuid.uuid4()), item["pertanyaan"], agent=agent):
                if event["type"] == "token":
                    answer.append(event["content"])
                elif event["type"] == "error":
                    error = event["code"]
            if error != "RATE_LIMITED":
                break
            await asyncio.sleep(20)
        latency = time.perf_counter() - started
        text = "".join(answer)
        called = {e["tool"] for e in tk.log}
        retrieved = [d for e in tk.log for d in e["doc_ids"]]
        verdict = None if error else await env.judge(item, text, "\n\n".join(e["text"] for e in tk.log))
        rows.append({
            "id": item["id"], "kategori": item["kategori"], "jawaban": text, "error": error,
            "latency_s": round(latency, 2), "tools": sorted(called),
            "tool_ok": tool_ok(item["tool_diharapkan"], called),
            "fact_recall": fact_recall(text, item.get("kunci_fakta", [])),
            "recall_at_k": recall_at_k(item.get("dokumen_sumber", []), retrieved),
            "benar": None if verdict is None else float(verdict.benar),
            "didukung": None if verdict is None else float(verdict.didukung),
            "alasan": verdict.alasan if verdict else "",
        })
        await asyncio.sleep(pause)
    return aggregate(rows), rows


# ---------- MLflow ----------
class ConfigModel(mlflow.pyfunc.PythonModel):
    """Membungkus konfigurasi terbaik agar dapat didaftarkan di Model Registry."""

    def load_context(self, context) -> None:
        self.config = json.loads(Path(context.artifacts["config"]).read_text(encoding="utf-8"))

    def predict(self, context, model_input, params=None):
        return [self.config]


def log_run(name: str, cfg: dict, metrics: dict, rows: list[dict], common: dict, tags: dict) -> str:
    with mlflow.start_run(run_name=name, nested=True) as run:
        mlflow.log_params({**common, **cfg})
        mlflow.set_tags(tags)
        mlflow.log_metrics({k: v for k, v in metrics.items() if v is not None})
        mlflow.log_metric("skor", score(metrics))
        mlflow.log_dict({"config": cfg, "rows": rows}, "hasil_per_soal.json")
        return run.info.run_id


def register_best(best_path: Path) -> dict:
    mlflow.pyfunc.log_model(
        name="agent_config", python_model=ConfigModel(), artifacts={"config": str(best_path)},
        registered_model_name=REGISTERED, pip_requirements=["mlflow"])
    client = mlflow.MlflowClient()
    version = max(int(v.version) for v in client.search_model_versions(f"name='{REGISTERED}'"))
    client.set_registered_model_alias(REGISTERED, "champion", str(version))
    return {"registered_model": REGISTERED, "version": version, "alias": "champion"}


def sha256_of(paths: list[Path]) -> str:
    digest = hashlib.sha256()
    for path in sorted(paths):
        digest.update(path.read_bytes())
    return digest.hexdigest()[:16]


def load_items(path: Path) -> list[dict]:
    items = [json.loads(line) for line in path.read_text(encoding="utf-8-sig").splitlines() if line.strip()]
    for item in items:
        missing = [k for k in REQUIRED if k not in item]
        if missing:
            raise ValueError(f"{item.get('id', '?')}: field kurang {missing}")
    if len({i["id"] for i in items}) != len(items):
        raise ValueError("id soal tidak unik")
    return items


def fmt(value) -> str:
    return "-" if value is None else f"{value:.2f}"


async def run_all(args, env, items, provisional, set_path, docs_dir) -> None:
    tuning, held = split(items)
    if args.smoke:
        tuning = tuning[:3]
    settings = env.settings
    common = {
        "llm_model": settings.llm_model, "embedding_model": settings.embedding_model,
        "thinking_level": settings.thinking_level, "eval_set": set_path.name,
        "eval_set_sha256": sha256_of([set_path]), "seed": 42, "n_tuning": len(tuning),
        "n_holdout": len(held), "provisional": provisional,
        "corpus_sha256": sha256_of(list(docs_dir.glob("*.md"))),
        "search": "smoke" if args.smoke else ("grid" if args.grid else "coordinate"),
    }
    with mlflow.start_run(run_name=f"seleksi-{datetime.now():%Y%m%d-%H%M}"):
        mlflow.log_params(common)
        mlflow.set_tag("provisional", str(provisional))

        async def evaluate_cfg(cfg: dict) -> dict:
            print(f"Run tuning: {cfg}")
            metrics, rows = await run_config(env, cfg, tuning, args.pause)
            log_run(f"tuning {cfg['prompt_version']} k{cfg['top_k']} c{cfg['chunk_size']}",
                    cfg, metrics, rows, common, {"split": "tuning"})
            print(f"  skor {score(metrics):.3f} | benar {fmt(metrics['benar'])} | "
                  f"fakta {fmt(metrics['fact_recall'])} | tool {fmt(metrics['tool_accuracy'])}")
            return metrics

        if args.smoke:
            await evaluate_cfg(dict(BASELINE))
            print("Smoke test selesai. Lihat hasilnya di UI MLflow.")
            return
        results = await search(evaluate_cfg, args.grid)
        best_cfg, best_tuning = pick_best(results)
        print(f"\nTerpilih (tuning): {best_cfg} skor {score(best_tuning):.3f}")

        holdout = {}
        for label, cfg in (("baseline", BASELINE), ("terbaik", best_cfg)):
            if label == "terbaik" and best_cfg == BASELINE:
                holdout[label] = holdout["baseline"]
                continue
            print(f"Run holdout {label}: {cfg}")
            metrics, rows = await run_config(env, cfg, held, args.pause)
            log_run(f"holdout-{label}", cfg, metrics, rows, common, {"split": "holdout"})
            holdout[label] = (metrics, rows)
        print("\n| Konfigurasi | skor holdout | benar | fakta | tool |\n|---|---|---|---|---|")
        for label, (m, _) in holdout.items():
            print(f"| {label} | {score(m):.3f} | {fmt(m['benar'])} | {fmt(m['fact_recall'])} | "
                  f"{fmt(m['tool_accuracy'])} |")

        if provisional:
            print("\nSoal masih SEMENTARA: best_config.json tidak ditulis dan model tidak didaftarkan.")
            return
        best_path = EVAL_DIR / "best_config.json"
        data = {**best_cfg, "dipilih_dari": "tuning", "skor_tuning": round(score(best_tuning), 4),
                "metrik_holdout": holdout["terbaik"][0], "metrik_holdout_baseline": holdout["baseline"][0],
                "llm_model": settings.llm_model, "eval_set": set_path.name,
                "eval_set_sha256": common["eval_set_sha256"], "corpus_sha256": common["corpus_sha256"],
                "dibuat": datetime.now().isoformat(timespec="seconds")}
        best_path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
        with mlflow.start_run(run_name="konfigurasi-terbaik", nested=True) as run:
            mlflow.log_params({**common, **best_cfg})
            mlflow.log_metrics({f"holdout_{k}": v for k, v in holdout["terbaik"][0].items()
                                if v is not None})
            info = register_best(best_path)
            data["mlflow"] = {**info, "run_id": run.info.run_id, "experiment": EXPERIMENT}
            best_path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
            mlflow.log_artifact(str(best_path))
        print(f"\nDitulis: {best_path}\nTerdaftar: {info}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluasi dan seleksi konfigurasi agent Jabotrip")
    parser.add_argument("--eval-set", type=Path, default=None)
    parser.add_argument("--tracking-uri", default="http://localhost:5000")
    parser.add_argument("--grid", action="store_true", help="seluruh kombinasi (27 run)")
    parser.add_argument("--smoke", action="store_true", help="uji cepat: 3 soal, 1 konfigurasi")
    parser.add_argument("--rpm", type=float, default=12, help="batas panggilan Gemini per menit")
    parser.add_argument("--pause", type=float, default=1.0, help="jeda antar soal (detik)")
    args = parser.parse_args()

    settings = get_settings()
    if not settings.google_api_key.get_secret_value():
        sys.exit("GOOGLE_API_KEY belum diisi")
    set_path = args.eval_set or next(
        (p for p in (EVAL_DIR / "eval_set.jsonl", EVAL_DIR / "eval_set_sementara.jsonl") if p.exists()))
    provisional = "sementara" in set_path.name
    if provisional:
        print("PERINGATAN: memakai soal SEMENTARA. Hasil hanya untuk uji alat, bukan untuk laporan.\n")
    docs_dir = Path(settings.docs_dir).resolve()
    mlflow.set_tracking_uri(args.tracking_uri)
    try:
        mlflow.search_experiments(max_results=1)
    except Exception:
        sys.exit(f"Server MLflow tidak terjangkau di {args.tracking_uri}. Jalankan dulu (lihat evaluation/README.md).")
    mlflow.set_experiment(EXPERIMENT)
    env = Env(settings, docs_dir, args.rpm)
    asyncio.run(run_all(args, env, load_items(set_path), provisional, set_path, docs_dir))


if __name__ == "__main__":
    main()