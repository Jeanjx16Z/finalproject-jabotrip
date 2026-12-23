# Evaluasi dan Seleksi Konfigurasi (MLflow)

Tanpa training model. Yang dibandingkan adalah konfigurasi agent LLM/RAG:

| Faktor | Pilihan |
|---|---|
| `prompt_version` | v1 (minimal), v2 (saat ini), v3 (jawaban lebih ringkas dan eksplisit) |
| `top_k` | 3, 5, 8 |
| `chunk_size` | 400, 800, 1200 |

Blok keamanan prompt selalu ikut di semua versi.

## Metrik
| Metrik | Arti |
|---|---|
| `benar` | Penilai LLM: jawaban konsisten dengan jawaban acuan (soal penolakan: menolak tanpa mengarang) |
| `didukung` | Penilai LLM: klaim jawaban ada di konteks tool |
| `fact_recall` | Porsi `kunci_fakta` yang muncul di jawaban (deterministik) |
| `tool_accuracy` | Tool yang dipanggil sesuai `tool_diharapkan` (sapaan/di luar scope: tanpa tool) |
| `recall_at_k` | Porsi dokumen sumber yang terambil retrieval |
| `latency_p95_s` | Persentil 95 waktu jawab |
| `skor` | 0.4 benar + 0.3 fact_recall + 0.2 tool_accuracy + 0.1 recall_at_k |

Penilai memakai model yang sama dengan agent, jadi dapat bias. `fact_recall` dan `tool_accuracy` adalah pembanding deterministik.

## Alur
1. Soal dibagi terstratifikasi per kategori (seed 42): 70% tuning, 30% holdout.
2. Pencarian di set tuning: baseline, lalu ubah satu faktor per run, lalu gabungan pemenang (8 run). `--grid` mencoba 27 kombinasi.
3. Baseline dan konfigurasi terpilih diukur di set holdout (angka untuk laporan).
4. Konfigurasi terpilih ditulis ke `evaluation/best_config.json` dan didaftarkan di Model Registry (`jabotrip-agent-config`, alias `champion`).
5. Backend membaca `best_config.json` saat startup (`prompt_version`, `top_k`, `chunk_size`). Variabel environment tetap menimpa file.

Selama soal masih `eval_set_sementara.jsonl`, `best_config.json` TIDAK ditulis. Soal final dari Ekon: `evaluation/eval_set.jsonl`.

## Menjalankan
Terminal 1, dari ROOT repo:
```bat
mlflow server --backend-store-uri sqlite:///evaluation/mlflow-data/mlflow.db --artifacts-destination ./evaluation/mlflow-data/artifacts --serve-artifacts --host 127.0.0.1 --port 5000
```
UI: http://localhost:5000

Terminal 2, dari folder `backend` (venv aktif):
```bat
python -m pip install -r ..\evaluation\requirements.txt
python ..\evaluation\evaluate.py --smoke
python ..\evaluation\evaluate.py
```
`--smoke` hanya 3 soal dan 1 konfigurasi untuk menguji koneksi. Run penuh memakai ratusan panggilan Gemini dan bisa memakan puluhan menit (skrip mengulang otomatis bila kuota penuh).

## Setelah selesai
- Commit `evaluation/best_config.json` dan `evaluation/mlflow-data/` agar riwayat run terlihat dari clean clone. Folder ini tidak berisi API key.
- Jalankan ulang `python scripts\run_injection.py` (backend) karena prompt atau top_k bisa berubah.
- `python -m app.ingest` agar index Qdrant memakai `chunk_size` terpilih (chunk usang dihapus otomatis).
- Ubah dokumen atau data? Jalankan ulang evaluasi, karena `corpus_sha256` di run lama tidak lagi cocok.
