# Jabotrip

Chatbot web dan pencari rute transportasi umum Jabodetabek (KRL, MRT, LRT).

## Arsitektur

```
Internet -> Cloudflare Quick Tunnel -> cloudflared
                                          |
Browser lokal (127.0.0.1:8080) ------> frontend (Nginx)
                                          |-- /api, /ws --> backend (FastAPI) --> Gemini, Exa
                                                               |--> Qdrant <-- ingest <-- dokumen/
                                                               |--> graph rute <-- data/
```

| Service | Fungsi |
|---|---|
| `frontend` | Nginx: menyajikan React dan mem-proxy `/api` serta `/ws` |
| `backend` | FastAPI; mulai setelah `ingest` selesai |
| `ingest` | Sekali jalan: mengisi Qdrant dari `dokumen/` |
| `qdrant` | Vector database (volume `qdrant_data`) |
| `cloudflared` | Membuat URL publik |
| `mlflow` | Opsional, UI eksperimen di http://localhost:5000 |

## Prasyarat

- Docker Desktop dengan integrasi WSL aktif (Settings > Resources > WSL integration)
- Git
- API key Gemini (`GOOGLE_API_KEY`). API key Exa opsional

## Cara menjalankan

```bash
git clone https://github.com/Jeanjx16Z/finalproject-jabotrip.git
cd finalproject-jabotrip
cp .env.example .env
nano .env                      # isi GOOGLE_API_KEY
docker compose up --build
```

URL publik muncul di log `cloudflared`, berbentuk `https://<acak>.trycloudflare.com`. Untuk menampilkannya lagi (dari terminal lain):

```bash
docker compose logs cloudflared | grep -o 'https://[-a-z0-9]*\.trycloudflare\.com' | tail -1
```

Akses lokal: http://localhost:8080

Menghentikan: `Ctrl+C`, lalu `docker compose down`. Tambahkan `-v` hanya jika ingin menghapus index Qdrant.

MLflow: `docker compose --profile mlflow up`

## Verifikasi

```bash
docker compose ps -a                          # ingest: Exited (0); lainnya Up
curl http://localhost:8080/api/health         # llm_configured dan index_ready harus true
```

Lalu buka URL publik, coba cari rute dan kirim satu pesan ke chatbot.

## Troubleshooting

| Gejala | Penyebab dan solusi |
|---|---|
| `Cannot connect to the Docker daemon` | Jalankan Docker Desktop dan aktifkan integrasi WSL untuk distro Anda |
| `port is already allocated` | Port 8080 dipakai. Ubah `127.0.0.1:8080:8080` menjadi `127.0.0.1:8081:8080` |
| `ingest` exit selain 0 | `docker compose logs ingest`. Periksa API key, kuota, dan nama model |
| `index_ready: false` | `GOOGLE_API_KEY` kosong. Isi `.env`, lalu `docker compose up -d --force-recreate` |
| URL tidak muncul atau error 1033 | Tunggu sekitar 1 menit, lalu `docker compose restart cloudflared` (URL berganti) |
| Jaringan memblokir tunnel | Coba jaringan lain, atau tambahkan `"--protocol", "http2"` pada `command` cloudflared |
| Ubah kode atau dokumen tidak terlihat | `docker compose up --build` |

## Bagian terlemah

- Quick Tunnel hanya untuk demo: URL berubah saat container dibuat ulang atau di-restart, dan tanpa jaminan uptime.
- Siapa pun yang tahu URL bisa memakai chatbot dan menghabiskan kuota API. Rate limit mengurangi risiko, bukan autentikasi.
- Rate limit dan memori chat disimpan di memori satu proses; hilang saat backend restart.
- Laptop harus menyala dan tidak sleep selama URL dipakai.

## Dokumen proyek

Lihat `AGENTS.md`, `docs/PRD.md`, `docs/TRD.md`, dan `docs/API_CONTRACT.md`.
