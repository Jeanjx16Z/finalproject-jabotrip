# TRD: Jabotrip

## Tech stack
| Lapisan | Teknologi |
|---|---|
| Frontend | React, Vite, TypeScript, Tailwind, disajikan Nginx |
| Backend | Python 3.12, FastAPI, Pydantic, WebSocket |
| Agent | LangGraph, LangChain, `langchain-google-genai` |
| Vector DB | Qdrant (cosine, 768 dimensi) |
| Web search | Exa |
| Experiment | MLflow (SQLite + artifact volume) |
| Infra | Docker Compose, Cloudflare Tunnel |

## Arsitektur
```
Browser -> nginx (frontend) -> /api, /ws -> backend -> Gemini
                                              |-> Qdrant <- ingest <- dokumen/
                                              |-> graph rute <- data/
                                              |-> Exa (domain resmi)
```
Satu origin lewat Nginx: tanpa CORS, dan tunnel cukup menunjuk ke `frontend:80`.

## Service compose
| Service | Catatan |
|---|---|
| `frontend` | Satu-satunya port publik (8080) |
| `backend` | Menunggu `ingest` selesai; punya healthcheck |
| `qdrant` | Volume persisten |
| `ingest` | One-shot, image backend. Tanpa key: log peringatan, exit 0 |
| `mlflow` | UI port 5000, bind ke 127.0.0.1 |
| `cloudflared` | Profile `tunnel` selama M0-M3; jadi default di M4 |

## Ingestion
1. Baca `dokumen/*.md`, validasi frontmatter.
2. Bersihkan teks, chunk per heading lalu per ukuran (awal: 800 karakter, overlap 100).
3. ID chunk = UUIDv5 dari `doc_id + isi` (idempoten). Hapus chunk usang.
4. Embed secara batch dengan retry/backoff, upsert ke Qdrant.
5. Simpan hash korpus; lewati jika tidak berubah.

## Agent
- Graph: `agent -> (tool -> agent)* -> jawaban`; LLM memilih tool atau menjawab langsung.
- Maksimal 4 iterasi tool. `thinking_level` awal `medium` (level minimal dapat menghentikan tool call terlalu dini).
- Urutan sumber: `find_route` / `search_docs`, lalu `web_search` hanya jika dokumen tidak cukup.
- Sumber diambil dari metadata hasil tool, **bukan** ditulis oleh LLM.
- Memori per `session_id`, in-memory, maksimal 10 giliran.

## Mesin rute
- Dijkstra dengan `heapq`, state `(stasiun, jalur)` agar penalti transit akurat: O(E log V).
- Graph dimuat sekali saat startup.
- Tiga prioritas: tercepat, termurah, paling sedikit transit.

## Keamanan
- Konten retrieval dan Exa diberi delimiter dan diperlakukan sebagai data.
- Semua tool read-only; argumen divalidasi Pydantic.
- Exa: `include_domains` dari allowlist; validasi ulang host hasil.
- Input maksimal 1000 karakter; rate limit per sesi dan IP.
- Frontend: render markdown tanpa raw HTML; link hanya `https`.
- Log tanpa API key.

## Evaluasi (MLflow)
- `evaluation/eval_set.jsonl`: 20-30 kasus, dibagi tuning dan holdout (70/30).
- Variasi: `prompt_version`, `top_k` {3,5,8}, `chunk_size` {400,800,1200}. Gunakan collection terpisah per chunk size.
- Metrik: hit@k, akurasi keputusan tool, groundedness (LLM judge), latency p95.
- Pilih konfigurasi pada set tuning, laporkan holdout.
- Registrasikan konfigurasi terbaik di Model Registry; ekspor ke `evaluation/best_config.json` yang dibaca backend.
- Commit `evaluation/mlflow-data/` agar riwayat run terlihat dari clean clone.
