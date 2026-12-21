# Jabotrip: Aturan Bersama untuk Semua AI Agent

Chatbot web rekomendasi **transportasi umum Jabodetabek**. Sumber kebenaran: `docs/PRD.md`, `docs/TRD.md`, `docs/API_CONTRACT.md`, `docs/WORKFLOW.md`.

## Keputusan terkunci
- LLM: `gemini-3.5-flash-lite`; embedding: `gemini-embedding-001` (keduanya lewat env)
- Agent: LangGraph + LangChain; tool: `search_docs` (Qdrant), `find_route` (graph), `web_search` (Exa)
- Tidak melatih model ML. Eksperimen LLM/RAG dicatat di MLflow
- Backend FastAPI (Python 3.12), frontend React + Vite + TypeScript
- Jalan dengan `docker compose up`; Cloudflare Tunnel ditunda sampai integrasi lokal stabil

## Kepemilikan folder
| Folder | PIC |
|---|---|
| `backend/`, `evaluation/` | Jeasen |
| `frontend/` | Darryl |
| `docker-compose.yml`, `*/Dockerfile`, `.env.example`, `README.md` | Atha |
| `dokumen/`, `data/` | Ekon |

## Aturan kerja agent
- Ubah hanya folder milik PIC yang sedang Anda bantu. Kebutuhan lintas folder ditulis sebagai catatan di PR.
- Jangan mengubah kontrak API atau skema data tanpa PR yang disetujui PIC terdampak.
- Komentar kode dan docstring wajib Bahasa Indonesia.
- Jangan commit secret. Jangan memasukkan key ke image atau bundle frontend.
- Jangan mengarang tarif, jadwal, atau rute. Data tanpa `source_url` tidak boleh dipakai.
- Cek dokumentasi terkini sebelum memakai API library, lalu pin versi di lockfile.
- Sertakan test untuk logika baru. Jangan klaim selesai sebelum test dijalankan.
